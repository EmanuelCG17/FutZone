from typing import Any, List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api import deps
from app.models.player import Player
from app.schemas.player import Player as PlayerSchema, PlayerCreate, PlayerUpdate
from app.models.user import User

router = APIRouter(redirect_slashes=False)

from app.models.team import Team

@router.get("", response_model=List[PlayerSchema])
def read_players(
    db: Session = Depends(deps.get_db),
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener lista de jugadores. Incluye 'Descubrimiento Virtual' de usuarios con rol 'player' 
    que aún no tienen perfil creado.
    """
    try:
        # 1. Obtener jugadores con perfil real
        query = db.query(Player)
        if search:
            search_filter = f"%{search}%"
            query = query.filter(
                (Player.first_name.ilike(search_filter)) | 
                (Player.last_name.ilike(search_filter))
            )
        
        real_players = query.all()
        
        # Convertir a diccionarios para asegurar compatibilidad total con el esquema
        players_data = []
        for p in real_players:
            players_data.append({
                "id": p.id,
                "user_id": p.user_id,
                "first_name": p.first_name,
                "last_name": p.last_name,
                "full_name": p.full_name,
                "position": p.position,
                "number": p.number,
                "team_id": p.team_id,
                "team_name": p.team_name
            })
            
        real_player_user_ids = {p.user_id for p in real_players if p.user_id}

        # 2. Descubrimiento Virtual: Buscar usuarios con rol 'player' sin perfil
        user_query = db.query(User).filter(User.role == "player")
        if search:
            search_filter = f"%{search}%"
            user_query = user_query.filter(User.full_name.ilike(search_filter))
        
        all_player_users = user_query.all()
        
        # Filtrar solo aquellos que no tienen perfil
        for user in all_player_users:
            if user.id not in real_player_user_ids:
                players_data.append({
                    "id": None, 
                    "user_id": user.id,
                    "first_name": user.full_name.split(" ")[0] if user.full_name else "Nuevo",
                    "last_name": " ".join(user.full_name.split(" ")[1:]) if user.full_name and " " in user.full_name else "Jugador",
                    "full_name": user.full_name or "Nuevo Jugador",
                    "position": "Pendiente de registro",
                    "number": 0,
                    "team_id": None,
                    "team_name": "Agente Libre"
                })

        return players_data[skip : skip + limit]
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Error en descubrimiento: {str(e)}")

@router.post("/invite-user/{user_id}")
def invite_user(
    *,
    db: Session = Depends(deps.get_db),
    user_id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Invitar a un USUARIO (que puede no tener perfil de jugador aún) a unirse al equipo.
    """
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    
    if target_user.role != "player":
        raise HTTPException(status_code=400, detail="El usuario invitado debe tener el rol de jugador")

    # Verificar si ya tiene equipo
    player = db.query(Player).filter(Player.user_id == user_id).first()
    if player and player.team_id:
        raise HTTPException(status_code=400, detail="El jugador ya tiene equipo")

    # Obtener el equipo del usuario que invita
    from app.models.team import Team
    team = db.query(Team).filter(Team.user_id == current_user.id).first()
    if not team and current_user.role != "admin":
        raise HTTPException(status_code=400, detail="No tienes un equipo asignado para invitar")

    target_team_name = team.name if team else "Equipo Administrador"
    team_id_val = team.id if team else 0

    # Lógica de límite de invitaciones (máximo 2 cada 5 horas)
    from datetime import datetime, timedelta
    from app.models.notification import Notification
    
    five_hours_ago = datetime.utcnow() - timedelta(hours=5)
    
    # Contar invitaciones previas de este equipo a este usuario en las últimas 5 horas
    # Usamos el marcador [TEAM_ID:x] para identificar el origen
    invitation_pattern = f"%[TEAM_ID:{team_id_val}]%"
    recent_invitations_count = db.query(Notification).filter(
        Notification.user_id == user_id,
        Notification.type == "invitation",
        Notification.created_at >= five_hours_ago,
        Notification.message.like(invitation_pattern)
    ).count()

    if recent_invitations_count >= 2:
        raise HTTPException(
            status_code=400, 
            detail="Se ha alcanzado el límite de 2 invitaciones a este jugador. Por favor, espera 5 horas para intentarlo de nuevo."
        )

    notification = Notification(
        user_id=user_id,
        title="Invitación a Equipo",
        # Incluimos un marcador técnico al final para que el frontend sepa a qué equipo redirigir
        message=f"El equipo {target_team_name} te ha invitado a postularte. ¡Úneteles ahora! [TEAM_ID:{team_id_val}]",
        type="invitation"
    )
    db.add(notification)
    db.commit()

    # Enviar correo de invitación
    try:
        from app.core.email import email_service
        email_service.send_invitation_email(
            to_email=target_user.email,
            player_name=target_user.full_name,
            team_name=target_team_name
        )
    except Exception as e:
        print(f"Error enviando correo de invitación: {e}")

    return {"msg": "Invitación enviada correctamente", "target": target_user.full_name}


@router.post("/invite-user/{notification_id}/decline")
def decline_invitation(
    *,
    db: Session = Depends(deps.get_db),
    notification_id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Declinar una invitación recibida. Envía una notificación de feedback al equipo.
    """
    from app.models.notification import Notification
    from app.models.team import Team
    
    notif = db.query(Notification).filter(Notification.id == notification_id, Notification.user_id == current_user.id).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Invitación no encontrada")

    # Extraer Team ID del mensaje
    import re
    match = re.search(r"\[TEAM_ID:(\d+)\]", notif.message or "")
    if match:
        team_id = int(match.group(1))
        team = db.query(Team).filter(Team.id == team_id).first()
        if team and team.user_id:
            # Notificar al dueño del equipo que el jugador declinó
            feedback = Notification(
                user_id=team.user_id,
                title="Invitación Declinada",
                message=f"El jugador {current_user.full_name or current_user.email} ha declinado la invitación para unirse a {team.name}.",
                type="info"
            )
            db.add(feedback)
    
    # Marcar la invitación original como leída
    notif.is_read = True
    db.commit()
    return {"msg": "Invitación declinada correctamente"}

@router.post("", response_model=PlayerSchema)
def create_player(
    *,
    db: Session = Depends(deps.get_db),
    player_in: PlayerCreate,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Crear un nuevo perfil de jugador.
    """
    # Verificar si el usuario ya tiene un registro de jugador
    if current_user.role == "player":
        existing = db.query(Player).filter(Player.user_id == current_user.id).first()
        if existing:
            raise HTTPException(status_code=400, detail="El usuario ya tiene un perfil de jugador")
    
    data = player_in.dict()
    
    # Asignar equipo automáticamente si el usuario actual tiene rol de equipo
    if current_user.role == "team":
        from app.models.team import Team
        team = db.query(Team).filter(Team.user_id == current_user.id).first()
        if team:
            data["team_id"] = team.id

    # Manejar división de nombre si solo se proporciona first_name pero contiene un nombre completo
    if data.get("first_name") and not data.get("last_name") and " " in data["first_name"]:
        parts = data["first_name"].split(" ", 1)
        data["first_name"] = parts[0]
        data["last_name"] = parts[1]

    player = Player(**data)
    
    # Si un jugador se está registrando a sí mismo
    if current_user.role == "player":
        player.user_id = current_user.id
        
    db.add(player)
    db.commit()
    db.refresh(player)
    return player

@router.get("/{id}", response_model=PlayerSchema)
def read_player(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener un jugador por su ID.
    """
    player = db.query(Player).filter(Player.id == id).first()
    if not player:
        raise HTTPException(status_code=404, detail="Jugador no encontrado")
    return player

@router.put("/{id}", response_model=PlayerSchema)
def update_player(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    player_in: PlayerUpdate,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Actualizar información de un jugador.
    """
    player = db.query(Player).filter(Player.id == id).first()
    if not player:
        raise HTTPException(status_code=404, detail="Jugador no encontrado")
    
    # Verificación de permisos
    if current_user.role in ["admin", "organizer"]:
        pass 
    elif current_user.role == "team":
        # Permitido si el jugador pertenece al equipo del usuario actual
        from app.models.team import Team
        team = db.query(Team).filter(Team.user_id == current_user.id).first()
        if not team or player.team_id != team.id:
            raise HTTPException(status_code=403, detail="No tienes permisos para actualizar este jugador")
    elif current_user.role == "player":
        # Permitido si es su propio registro
        if player.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Solo puedes actualizar tu propio perfil de jugador")
    else:
        raise HTTPException(status_code=403, detail="Permisos insuficientes")

    update_data = player_in.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(player, field, value)
    
    db.commit()
    db.refresh(player)
    return player

@router.delete("/{id}", response_model=PlayerSchema)
def delete_player(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.RoleChecker(["admin"])),
) -> Any:
    """
    Eliminar un registro de jugador. Solo Admin (permanente).
    """
    player = db.query(Player).filter(Player.id == id).first()
    if not player:
        raise HTTPException(status_code=404, detail="Jugador no encontrado")
    db.delete(player)
    db.commit()
    return player

@router.post("/{id}/release", response_model=PlayerSchema)
def release_player(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Liberar al jugador de su equipo actual (convertirlo en Agente Libre).
    """
    player = db.query(Player).filter(Player.id == id).first()
    if not player:
        raise HTTPException(status_code=404, detail="Jugador no encontrado")
    
    # Verificar permisos: Admin, Organizador o Dueño del equipo
    if current_user.role not in ["admin", "organizer"]:
        if not player.team_id:
            raise HTTPException(status_code=400, detail="El jugador ya es agente libre")
        
        from app.models.team import Team
        team = db.query(Team).filter(Team.id == player.team_id).first()
        if not team or team.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="No tienes permiso para liberar a este jugador")

    player.team_id = None
    db.commit()
    db.refresh(player)
    return player

@router.get("/{id}/stats", response_model=Any)
def read_player_stats(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener estadísticas detalladas del jugador.
    """
    from app.models.goal import Goal
    from app.models.card import Card
    from app.models.match_player import MatchPlayer
    from sqlalchemy import func

    # Partidos jugados
    matches_played = db.query(func.count(MatchPlayer.id)).filter(MatchPlayer.player_id == id).scalar() or 0
    
    # Goles (Normales y Penales, excluyendo autogoles)
    goals = db.query(func.count(Goal.id)).filter(
        Goal.player_id == id,
        Goal.type != "own_goal"
    ).scalar() or 0
    
    # Tarjetas Amarillas
    yellow_cards = db.query(func.count(Card.id)).filter(
        Card.player_id == id,
        Card.type == "yellow"
    ).scalar() or 0
    
    # Tarjetas Rojas
    red_cards = db.query(func.count(Card.id)).filter(
        Card.player_id == id,
        Card.type == "red"
    ).scalar() or 0
    
    return {
        "matchesPlayed": matches_played,
        "goals": goals,
        "assists": 0, # Por implementar si es necesario
        "minutesPlayed": 0, # Por implementar si es necesario
        "yellowCards": yellow_cards,
        "redCards": red_cards
    }

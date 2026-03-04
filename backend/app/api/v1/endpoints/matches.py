from typing import Any, List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.api import deps
from app.models.match import Match
from app.models.tournament import Tournament
from app.models.team import Team
from app.models.referee import Referee
from app.schemas.match import Match as MatchSchema, MatchCreate, MatchUpdate
from app.models.user import User
from app.models.player import Player

router = APIRouter(redirect_slashes=False)

@router.get("/my-assigned", response_model=List[Any])
def read_my_matches(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener los partidos asignados al árbitro actual.
    """
    referee = db.query(Referee).filter(Referee.user_id == current_user.id).first()
    if not referee:
        return []
    
    matches = db.query(Match).filter(Match.referee_id == referee.id).all()
    results = []
    for m in matches:
        results.append({
            "id": m.id,
            "tournament_id": m.tournament_id,
            "home_team_name": m.home_team.name if m.home_team else "Equipo A",
            "away_team_name": m.away_team.name if m.away_team else "Equipo B",
            "tournament_name": m.tournament.name if m.tournament else "Torneo",
            "matchday": m.matchday,
            "date": str(m.date) if m.date else None,
            "time": m.time,
            "venue": m.venue,
            "status": m.status,
            "home_score": m.home_score,
            "away_score": m.away_score,
            "home_team_id": m.home_team_id,
            "away_team_id": m.away_team_id,
            "referee_id": m.referee_id,
            "referee_name": m.referee.name if m.referee else "Sin asignar",
            "observations": m.observations
        })
    return results

@router.get("", response_model=List[Any])
def read_matches(
    db: Session = Depends(deps.get_db),
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener todos los partidos con información básica esencial.
    """
    try:
        matches = db.query(Match).offset(skip).limit(limit).all()
        results = []
        for m in matches:
            results.append({
                "id": m.id,
                "tournament_id": m.tournament_id,
                "home_team_name": m.home_team.name if m.home_team else "Equipo A",
                "away_team_name": m.away_team.name if m.away_team else "Equipo B",
                "tournament_name": m.tournament.name if m.tournament else "Torneo",
                "matchday": m.matchday,
                "date": str(m.date) if m.date else None,
                "time": m.time,
                "venue": m.venue,
                "status": m.status,
                "home_score": m.home_score,
                "away_score": m.away_score,
                "home_team_id": m.home_team_id,
                "away_team_id": m.away_team_id,
                "referee_id": m.referee_id,
                "referee_name": m.referee.name if m.referee else "Sin asignar",
                "observations": m.observations
            })
        return results
    except Exception:
        raise HTTPException(status_code=500, detail="Error al cargar partidos")

@router.get("/{id}", response_model=Any)
def read_match(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener un partido por su ID.
    """
    match = db.query(Match).filter(Match.id == id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Partido no encontrado")
        
    from app.schemas.match import Match as MatchSchema
    return MatchSchema.model_validate(match).model_dump(mode='json')


@router.post("", response_model=Any)
def create_match(
    *,
    db: Session = Depends(deps.get_db),
    match_in: MatchCreate,
    current_user: User = Depends(deps.RoleChecker(["admin", "organizer"])),
) -> Any:
    """
    Crear un nuevo partido. Solo Admin u Organizador.
    """
    # Verificación de propiedad para organizadores
    tournament = db.query(Tournament).filter(Tournament.id == match_in.tournament_id).first()
    if not tournament:
        raise HTTPException(status_code=404, detail="Torneo no encontrado")
        
    if current_user.role == "organizer" and tournament.organizer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Solo puedes crear partidos para tus propios torneos")

    match = Match(**match_in.dict())
    db.add(match)
    db.commit()
    db.refresh(match)
    
    from fastapi.encoders import jsonable_encoder
    from app.schemas.match import Match as MatchSchema
    return MatchSchema.model_validate(match).model_dump(mode='json')

@router.put("/{id}", response_model=Any)
def update_match(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    match_in: MatchUpdate,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Actualizar un partido existente (marcador, observaciones, etc.).
    PUNTO DE SEGURIDAD CRÍTICO: Aquí se verifica quién está intentando modificar el partido.
    """
    match = db.query(Match).filter(Match.id == id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Partido no encontrado")

    # --- CONTROL DE ACCESO BÁSICO ---
    if current_user.role == "admin":
        pass # Los administradores tienen acceso total al sistema.
    elif current_user.role == "organizer":
        # REGLA DE NEGOCIO SEGURA: Un organizador solo puede modificar resultados
        # si él mismo es el dueño (organizer_id) del torneo al que pertenece el partido.
        if match.tournament.organizer_id != current_user.id:
            raise HTTPException(status_code=403, detail="Solo puedes actualizar partidos de tus propios torneos")
    elif current_user.role == "referee":
        # Verificar si este usuario es un árbitro y si está asignado a ESTE partido
        referee = db.query(Referee).filter(Referee.user_id == current_user.id).first()
        if not referee:
            raise HTTPException(status_code=403, detail="El usuario no es un árbitro registrado")
        
        if match.referee_id != referee.id:
            raise HTTPException(
                status_code=403, 
                detail="No estás asignado a este partido como árbitro"
            )
            
        # Regla: El árbitro solo puede editar si el partido NO ha sido jugado aún
        # Una vez jugado, solo Admin/Organizador pueden editar.
        if match.status == "played":
            raise HTTPException(
                status_code=403,
                detail="El partido ya está finalizado. Solo Admin u Organizador pueden editarlo ahora."
            )
    else:
        raise HTTPException(status_code=403, detail="No tienes permisos suficientes")

    old_referee_id = match.referee_id
    update_data = match_in.dict(exclude_unset=True)
    
    # Extraer datos adicionales para manejarlos por separado
    goals_data = update_data.pop("goals", None)
    cards_data = update_data.pop("cards", None)
    players_data = update_data.pop("players", None)
    
    for field, value in update_data.items():
        if hasattr(match, field):
            setattr(match, field, value)
    
    # Notificar al árbitro si se asigna o cambia
    if "referee_id" in update_data and update_data["referee_id"] != old_referee_id:
        try:
            from app.models.notification import Notification
            from app.core.email import email_service
            
            new_referee = db.query(Referee).filter(Referee.id == update_data["referee_id"]).first()
            if new_referee and new_referee.user_id:
                match_info = f"{match.home_team.name} vs {match.away_team.name} - Fecha: {match.date} {match.time}"
                
                notif = Notification(
                    user_id=new_referee.user_id,
                    title="Nueva Asignación de Partido",
                    message=f"Has sido asignado para pitar el partido {match.home_team.name} vs {match.away_team.name}.",
                    type="info"
                )
                db.add(notif)
                
                # Enviar correo al árbitro
                referee_user = db.query(User).filter(User.id == new_referee.user_id).first()
                if referee_user:
                    email_service.send_match_assignment_email(
                        to_email=referee_user.email,
                        referee_name=referee_user.full_name,
                        match_info=match_info
                    )
                    
        except Exception:
            pass

    # Manejar Goles si se proporcionan
    if goals_data is not None:
        from app.models.goal import Goal
        db.query(Goal).filter(Goal.match_id == id).delete()
        for goal_item in goals_data:
            goal = Goal(
                match_id=id,
                player_id=goal_item["player_id"],
                team_id=goal_item["team_id"],
                minute=goal_item.get("minute"),
                type=goal_item.get("type", "normal")
            )
            db.add(goal)

    # Manejar Tarjetas si se proporcionan
    if cards_data is not None:
        from app.models.card import Card
        db.query(Card).filter(Card.match_id == id).delete()
        for card_item in cards_data:
            card = Card(
                match_id=id,
                player_id=card_item["player_id"],
                team_id=card_item["team_id"],
                minute=card_item.get("minute"),
                type=card_item.get("type", "yellow")
            )
            db.add(card)

    # Manejar Participación de Jugadores si se proporciona
    if players_data is not None:
        from app.models.match_player import MatchPlayer
        db.query(MatchPlayer).filter(MatchPlayer.match_id == id).delete()
        for player_id in players_data:
            player = db.query(Player).filter(Player.id == player_id).first()
            if player:
                mp = MatchPlayer(
                    match_id=id,
                    player_id=player_id,
                    team_id=player.team_id
                )
                db.add(mp)
            
    db.commit()
    db.refresh(match)
    
    # --- AUTO-FINALIZATION LOGIC ---
    if match.status == "played":
        try:
            tournament = match.tournament
            if tournament:
                # 1. League mode: finishes when ALL matches are played
                if tournament.type == "League":
                    all_matches = db.query(Match).filter(Match.tournament_id == tournament.id).all()
                    if all_matches and all(m.status == "played" for m in all_matches):
                        tournament.status = "finished"
                        db.commit()
                
                # 2. Knockout/Mixed mode: finishes ONLY when a match labeled "Final" is played
                # or if the organizer manually closes it. 
                # For now, we look if the observations say "Final" (as set in generation)
                elif match.observations and "Final" in match.observations:
                    tournament.status = "finished"
                    db.commit()
                    print(f"Tournament {tournament.id} ({tournament.name}) finished by FINAL match.")
        except Exception as e:
            print(f"Error in auto-finalization: {e}")

    from app.schemas.match import Match as MatchSchema
    return MatchSchema.model_validate(match).model_dump(mode='json')


@router.delete("/{id}", response_model=Any)
def delete_match(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.RoleChecker(["admin", "organizer"])),
) -> Any:
    """
    Eliminar un partido. Solo Admin u Organizador.
    """
    match = db.query(Match).filter(Match.id == id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Partido no encontrado")
        
    # Verificación de propiedad para organizadores
    if current_user.role == "organizer" and match.tournament.organizer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Solo puedes eliminar partidos de tus propios torneos")
        
    try:
        from app.schemas.match import Match as MatchSchema
        match_data = MatchSchema.model_validate(match).model_dump(mode='json')
        
        db.delete(match)
        db.commit()
        return match_data
    except Exception:
        raise HTTPException(status_code=500, detail="Error al eliminar")

@router.put("/{id}/reschedule", response_model=Any)
def reschedule_match(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    reschedule_in: MatchUpdate,
    current_user: User = Depends(deps.RoleChecker(["admin", "organizer"])),
) -> Any:
    """
    Reprogramar la fecha, hora o lugar de un partido.
    """
    match = db.query(Match).filter(Match.id == id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Partido no encontrado")
    
    # Verificación de propiedad para organizadores
    if current_user.role == "organizer" and match.tournament.organizer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Solo puedes reprogramar partidos de tus propios torneos")
    
    match.date = reschedule_in.date
    match.time = reschedule_in.time
    match.venue = reschedule_in.venue
    
    db.commit()
    db.refresh(match)
    
    from fastapi.encoders import jsonable_encoder
    from app.schemas.match import Match as MatchSchema
    return MatchSchema.model_validate(match).model_dump(mode='json')

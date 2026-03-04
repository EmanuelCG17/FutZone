from typing import Any, List
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from app.api import deps
from app.models.player_application import PlayerApplication
from app.models.player import Player
from app.models.team import Team
from app.schemas.player_application import PlayerApplication as PlayerApplicationSchema, PlayerApplicationCreate, PlayerApplicationUpdate
from app.models.user import User
from app.models.notification import Notification

router = APIRouter(redirect_slashes=False)

@router.post("", response_model=PlayerApplicationSchema)
def create_application(
    *,
    db: Session = Depends(deps.get_db),
    application_in: PlayerApplicationCreate,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Permitir que un jugador se postule a un equipo específico.
    """
    if current_user.role != "player":
        raise HTTPException(status_code=403, detail="Solo los jugadores pueden postularse a equipos")
    
    player = db.query(Player).filter(Player.user_id == current_user.id).first()
    if not player:
        # Crear automáticamente un perfil de jugador si no existe
        try:
            player = Player(
                user_id=current_user.id,
                first_name=current_user.full_name.split(" ")[0] if current_user.full_name else "Jugador",
                last_name=" ".join(current_user.full_name.split(" ")[1:]) if current_user.full_name and " " in current_user.full_name else "",
                position="Por definir"
            )
            db.add(player)
            db.commit()
            db.refresh(player)
        except Exception as e:
            db.rollback()
            raise HTTPException(status_code=500, detail=f"Error al crear perfil de jugador: {str(e)}")

    # Restringir si el jugador ya pertenece a un equipo
    if player.team_id:
        raise HTTPException(
            status_code=400, 
            detail="Ya perteneces a un equipo. No puedes postularte a otros."
        )

    # Verificar si ya existe una postulación pendiente para el mismo equipo
    existing = db.query(PlayerApplication).filter(
        PlayerApplication.player_id == player.id,
        PlayerApplication.team_id == application_in.team_id,
        PlayerApplication.status == "pending"
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Ya tienes una postulación pendiente para este equipo")

    application = PlayerApplication(
        **application_in.dict(),
        player_id=player.id,
        status="pending"
    )
    db.add(application)
    
    # Notificar al dueño del equipo
    team = db.query(Team).filter(Team.id == application_in.team_id).first()
    if team and team.user_id:
        notif = Notification(
            user_id=team.user_id,
            title="Nueva Postulación Recibida",
            message=f"El jugador {player.full_name} se ha postulado a tu equipo {team.name}.",
            type="info"
        )
        db.add(notif)

    db.commit()
    db.refresh(application)
    return application

@router.get("/team/{team_id}", response_model=List[PlayerApplicationSchema])
def read_team_applications(
    team_id: int,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener la lista de postulaciones recibidas por un equipo.
    """
    if current_user.role not in ["admin", "organizer", "team"]:
        raise HTTPException(status_code=403, detail="Permisos insuficientes")

    # Seguridad: Si el usuario es tipo 'team', debe ser el dueño del equipo solicitado
    if current_user.role == "team":
        team = db.query(Team).filter(Team.id == team_id).first()
        if not team or team.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="No eres el propietario de este equipo")

    applications = db.query(PlayerApplication).filter(PlayerApplication.team_id == team_id).all()
    
    results = []
    for app in applications:
        app_data = PlayerApplicationSchema.model_validate(app)
        app_data.player_name = app.player.full_name
        app_data.team_name = app.team.name
        results.append(app_data)
        
    return results

@router.put("/{id}/status", response_model=PlayerApplicationSchema)
def update_application_status(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    status_in: PlayerApplicationUpdate,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Aceptar o rechazar una postulación de jugador.
    """
    if current_user.role not in ["admin", "organizer", "team"]:
        raise HTTPException(status_code=403, detail="Permisos insuficientes")

    application = db.query(PlayerApplication).filter(PlayerApplication.id == id).first()
    if not application:
        raise HTTPException(status_code=404, detail="Postulación no encontrada")

    application.status = status_in.status
    
    # Si se acepta, actualizar el equipo y posición del jugador
    if status_in.status == "accepted":
        player = db.query(Player).filter(Player.id == application.player_id).first()
        player.team_id = application.team_id
        if application.position:
            player.position = application.position
    
    db.commit()
    db.refresh(application)

    # Respuesta rápida utilizando tareas en segundo plano para notificaciones y correos
    background_tasks.add_task(notify_player_of_application_status, application.id, status_in.status)

    return application

def notify_player_of_application_status(application_id: int, status: str):
    """Lógica asíncrona para notificaciones y envío de correos electrónicos"""
    from app.db.session import SessionLocal
    db = SessionLocal()
    try:
        from app.models.player_application import PlayerApplication
        from app.models.player import Player
        from app.models.notification import Notification
        from app.core.email import email_service
        from app.models.user import User

        application = db.query(PlayerApplication).filter(PlayerApplication.id == application_id).first()
        if not application:
            return

        player_record = db.query(Player).filter(Player.id == application.player_id).first()
        if player_record and player_record.user_id:
            status_text = "aceptada" if status == "accepted" else "rechazada"
            notif = Notification(
                user_id=player_record.user_id,
                title=f"Postulación {status_text.capitalize()}",
                message=f"Tu postulación al equipo {application.team.name} ha sido {status_text}.",
                type="success" if status == "accepted" else "warning"
            )
            db.add(notif)
            db.commit()
            
            # Enviar Correo de Estado de Postulación
            player_user = db.query(User).filter(User.id == player_record.user_id).first()
            if player_user:
                email_service.send_application_status_email(
                    to_email=player_user.email,
                    player_name=player_user.full_name,
                    team_name=application.team.name,
                    status=status
                )
    except Exception as e:
        print(f"Error en notificación asíncrona: {e}")
    finally:
        db.close()

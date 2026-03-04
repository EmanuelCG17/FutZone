from typing import Any, List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api import deps
from app.models.team import Team
from app.schemas.team import Team as TeamSchema, TeamCreate, TeamUpdate
from app.models.user import User

router = APIRouter(redirect_slashes=False)

@router.get("", response_model=List[TeamSchema])
def read_teams(
    db: Session = Depends(deps.get_db),
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener equipos.
    - Rol de Equipo: solo sus propios equipos.
    - Admin/Organizador: todos los equipos.
    """
    if current_user.role == "team":
        # Los usuarios de tipo equipo solo ven sus propios equipos
        teams = db.query(Team).filter(Team.user_id == current_user.id).offset(skip).limit(limit).all()
    else:
        # Admin y organizadores ven todos los equipos
        teams = db.query(Team).offset(skip).limit(limit).all()
    return teams

@router.get("/me", response_model=TeamSchema)
def read_team_me(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener el equipo del usuario actual.
    """
    team = db.query(Team).filter(Team.user_id == current_user.id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Perfil de equipo no encontrado para este usuario")
    return team

@router.post("", response_model=TeamSchema)
def create_team(
    *,
    db: Session = Depends(deps.get_db),
    team_in: TeamCreate,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Crear un nuevo equipo e inscribirlo inicialmente en un torneo si se proporciona.
    """
    # Manejar tournament_id por separado de la creación del modelo
    team_data = team_in.dict(exclude={"tournament_id"})
    tournament_id = team_in.tournament_id
    
    team = Team(**team_data)
    if current_user.role == "team":
        team.user_id = current_user.id
    
    db.add(team)
    db.commit()
    db.refresh(team)

    # Inscripción inicial en torneo (Muchos a Muchos)
    if tournament_id:
        from app.models.team_tournament import TeamTournament
        from app.models.tournament import Tournament
        from app.models.notification import Notification
        from app.models.match import Match
        
        try:
            # Verificar si el torneo existe
            tournament = db.query(Tournament).filter(Tournament.id == tournament_id).first()
            if tournament:
                # --- REGISTRATION LOCK ---
                if tournament.status not in ["planned", "open"]:
                    # We don't raise an exception here because the team was already created successfully
                    # But we don't proceed with enrollment
                    print(f"Registration Lock: Tournament {tournament_id} status is {tournament.status}. Skipping enrollment.")
                else:
                    enrollment = TeamTournament(team_id=team.id, tournament_id=tournament_id)
                    db.add(enrollment)
                    db.commit()
                    db.refresh(team)
                    
                    # Notificar al Organizador
                    if tournament.organizer_id:
                        notif = Notification(
                            user_id=tournament.organizer_id,
                            title="Nuevo Equipo Registrado",
                            message=f"El equipo {team.name} se ha unido al torneo {tournament.name}.",
                            type="info"
                        )
                        db.add(notif)
                        db.commit()
                        
                        # Enviar correo al Organizador
                        organizer = db.query(User).filter(User.id == tournament.organizer_id).first()
                        if organizer:
                            from app.core.email import email_service
                            email_service.send_tournament_registration_email(
                                to_email=organizer.email,
                                organizer_name=organizer.full_name,
                                team_name=team.name,
                                tournament_name=tournament.name
                            )
        except Exception as e:
            print(f"Error handling initial enrollment: {e}")

    return team

@router.get("/{id}", response_model=TeamSchema)
def read_team(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener un equipo por su ID.
    """
    team = db.query(Team).filter(Team.id == id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")
    return team

@router.put("/{id}", response_model=TeamSchema)
def update_team(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    team_in: TeamUpdate,
    current_user: User = Depends(deps.RoleChecker(["admin", "team", "organizer"])),
) -> Any:
    """
    Actualizar información de un equipo.
    """
    team = db.query(Team).filter(Team.id == id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")
    
    # Verificación de propiedad
    if current_user.role == "team":
        if team.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Solo puedes actualizar tu propio equipo")
    elif current_user.role == "organizer":
        # Verificar si el organizador maneja algún torneo en el que esté este equipo
        owned_tournaments = [t.id for t in team.tournaments if t.organizer_id == current_user.id]
        if not owned_tournaments and current_user.role != "admin":
             raise HTTPException(status_code=403, detail="Solo puedes actualizar equipos de tus propios torneos")

    update_data = team_in.dict(exclude_unset=True)
    tournament_id = update_data.pop("tournament_id", None)
    
    for field, value in update_data.items():
        setattr(team, field, value)
    
    db.commit()
    db.refresh(team)
    
    # Manejar actualización de inscripción en torneo (Añadir solo si no está ya)
    if tournament_id:
        from app.models.team_tournament import TeamTournament
        from app.models.tournament import Tournament
        from app.models.notification import Notification
        from app.core.email import email_service
        
        try:
            existing = db.query(TeamTournament).filter(
                TeamTournament.team_id == team.id,
                TeamTournament.tournament_id == tournament_id
            ).first()
            
            if not existing:
                tournament = db.query(Tournament).filter(Tournament.id == tournament_id).first()
                if tournament:
                    enrollment = TeamTournament(team_id=team.id, tournament_id=tournament_id)
                    db.add(enrollment)
                    db.commit()
                    db.refresh(team)
                    
                    if tournament.organizer_id:
                        notif = Notification(
                            user_id=tournament.organizer_id,
                            title="Nuevo Equipo Registrado",
                            message=f"El equipo {team.name} se ha unido al torneo {tournament.name}.",
                            type="info"
                        )
                        db.add(notif)
                        db.commit()
                        
                        organizer = db.query(User).filter(User.id == tournament.organizer_id).first()
                        if organizer:
                            email_service.send_tournament_registration_email(
                                to_email=organizer.email,
                                organizer_name=organizer.full_name,
                                team_name=team.name,
                                tournament_name=tournament.name
                            )
        except Exception as e:
            print(f"Error handling enrollment on update: {e}")

    return team

@router.delete("/{id}", response_model=TeamSchema)
def delete_team(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.RoleChecker(["admin", "team", "organizer"])),
) -> Any:
    """
    Eliminar un equipo.
    """
    team = db.query(Team).filter(Team.id == id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")
        
    # Verificación de propiedad
    if current_user.role == "team":
        if team.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Solo puedes eliminar tu propio equipo")
    elif current_user.role == "organizer":
        if team.tournament and team.tournament.organizer_id != current_user.id:
            raise HTTPException(status_code=403, detail="Solo puedes eliminar equipos de tus propios torneos")
            
    db.delete(team)
    db.commit()
    return team

@router.get("/{id}/players", response_model=List[Any])
def read_team_players(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener los jugadores de un equipo específico.
    """
    from app.models.player import Player
    players = db.query(Player).filter(Player.team_id == id).all()
    return players

@router.post("/{id}/tournaments/{tournament_id}", response_model=TeamSchema)
def enroll_team_in_tournament(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    tournament_id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Inscribir un equipo en un torneo.
    """
    from app.models.team_tournament import TeamTournament
    from app.models.tournament import Tournament
    from app.models.notification import Notification
    
    team = db.query(Team).filter(Team.id == id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")
    
    if current_user.role == "team" and team.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="No autorizado")
    
    tournament = db.query(Tournament).filter(Tournament.id == tournament_id).first()
    if not tournament:
        raise HTTPException(status_code=404, detail="Torneo no encontrado")
    
    # --- REGISTRATION LOCK: Check if tournament has started ---
    if tournament.status not in ["planned", "open"]:
        raise HTTPException(
            status_code=400, 
            detail="Falla Regla: Las inscripciones están cerradas (fixture ya generado o torneo en curso)."
        )
    
    existing = db.query(TeamTournament).filter(
        TeamTournament.team_id == id,
        TeamTournament.tournament_id == tournament_id
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Ya está inscrito")
    
    enrollment = TeamTournament(team_id=id, tournament_id=tournament_id)
    db.add(enrollment)
    db.commit()
    db.refresh(team)
    
    try:
        notif = Notification(
            user_id=tournament.organizer_id,
            type="team_registration",
            title="Nuevo Equipo Inscrito",
            message=f"El equipo '{team.name}' se ha inscrito en '{tournament.name}'."
        )
        db.add(notif)
        db.commit()
        
        # Enviar correo al Organizador (Solicitud del usuario)
        if tournament.organizer_id:
            organizer = db.query(User).filter(User.id == tournament.organizer_id).first()
            if organizer:
                from app.core.email import email_service
                email_service.send_tournament_registration_email(
                    to_email=organizer.email,
                    organizer_name=organizer.full_name,
                    team_name=team.name,
                    tournament_name=tournament.name
                )
    except Exception as e:
        print(f"Error sending enrollment notification: {e}")
        pass
    
    return team

@router.delete("/{id}/tournaments/{tournament_id}", response_model=TeamSchema)
def unenroll_team_from_tournament(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    tournament_id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Retirar un equipo de un torneo.
    """
    from app.models.team_tournament import TeamTournament
    
    team = db.query(Team).filter(Team.id == id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")
    
    from app.models.tournament import Tournament
    tournament = db.query(Tournament).filter(Tournament.id == tournament_id).first()
    if not tournament:
        raise HTTPException(status_code=404, detail="Torneo no encontrado")

    # Permisos: El dueño del equipo, el Admin, o el Organizador del torneo
    is_owner = current_user.role == "team" and team.user_id == current_user.id
    is_admin = current_user.role == "admin"
    is_organizer = current_user.role == "organizer" and tournament.organizer_id == current_user.id
    
    if not (is_owner or is_admin or is_organizer):
        raise HTTPException(status_code=403, detail="No tienes permisos para retirar este equipo")
    
    enrollment = db.query(TeamTournament).filter(
        TeamTournament.team_id == id,
        TeamTournament.tournament_id == tournament_id
    ).first()
    
    if not enrollment:
        raise HTTPException(status_code=404, detail="No inscrito")
    
    db.delete(enrollment)
    db.commit()
    db.refresh(team)
    
    return team

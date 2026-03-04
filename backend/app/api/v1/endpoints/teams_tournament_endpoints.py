"""
Nuevos endpoints para la inscripción de equipos en torneos.
Integrar estos endpoints en teams.py si se requiere consolidación.
"""

from app.models.team_tournament import TeamTournament
from app.models.tournament import Tournament

@router.post("/{id}/tournaments/{tournament_id}", response_model=TeamSchema)
def enroll_team_in_tournament(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    tournament_id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Inscribir un equipo en un torneo específico.
    """
    # Obtener equipo
    team = db.query(Team).filter(Team.id == id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")
    
    # Verificar propiedad (rol de equipo) o permisos de admin/organizador
    if current_user.role == "team" and team.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="No autorizado para modificar este equipo")
    
    # Obtener torneo
    tournament = db.query(Tournament).filter(Tournament.id == tournament_id).first()
    if not tournament:
        raise HTTPException(status_code=404, detail="Torneo no encontrado")
    
    # Verificar si el torneo permite inscripciones (estado 'planned' u 'open')
    if tournament.status not in ["planned", "open"]:
        raise HTTPException(
            status_code=400, 
            detail="Las inscripciones para este torneo están cerradas"
        )

    # Verificar si ya está inscrito
    existing = db.query(TeamTournament).filter(
        TeamTournament.team_id == id,
        TeamTournament.tournament_id == tournament_id
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="El equipo ya está inscrito en este torneo")
    
    # Crear inscripción
    enrollment = TeamTournament(team_id=id, tournament_id=tournament_id)
    db.add(enrollment)
    db.commit()
    db.refresh(team)
    
    # Notificar al organizador
    try:
        from app.models.notification import Notification
        notif = Notification(
            user_id=tournament.organizer_id,
            type="team_registration",
            title="Nuevo Equipo Inscrito",
            message=f"El equipo '{team.name}' se ha inscrito en tu torneo '{tournament.name}'."
        )
        db.add(notif)
        db.commit()
    except Exception as e:
        print(f"Error creando notificación: {e}")
    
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
    Retirar la inscripción de un equipo en un torneo.
    """
    # Obtener equipo
    team = db.query(Team).filter(Team.id == id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")
    
    # Verificar propiedad (rol de equipo) o permisos de admin/organizador
    if current_user.role == "team" and team.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="No autorizado para modificar este equipo")
    
    # Buscar inscripción
    enrollment = db.query(TeamTournament).filter(
        TeamTournament.team_id == id,
        TeamTournament.tournament_id == tournament_id
    ).first()
    
    if not enrollment:
        raise HTTPException(status_code=404, detail="El equipo no está inscrito en este torneo")
    
    # Eliminar inscripción
    db.delete(enrollment)
    db.commit()
    db.refresh(team)
    
    return team

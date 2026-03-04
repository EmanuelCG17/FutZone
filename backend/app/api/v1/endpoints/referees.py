from typing import Any, List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.api import deps
from app.models.referee import Referee
from app.models.match import Match
from app.schemas.referee import Referee as RefereeSchema, RefereeCreate, RefereeUpdate
from app.models.user import User
from sqlalchemy import func

router = APIRouter(redirect_slashes=False)

@router.get("", response_model=List[RefereeSchema])
def read_referees(
    db: Session = Depends(deps.get_db),
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener lista de árbitros con su conteo de partidos.
    """
    # Consultar árbitros y contar sus partidos
    referees = db.query(Referee).offset(skip).limit(limit).all()
    
    results = []
    for referee in referees:
        match_count = db.query(func.count(Match.id)).filter(Match.referee_id == referee.id).scalar()
        
        # Convertir a dict y añadir matchesCount
        referee_data = RefereeSchema.model_validate(referee).model_dump()
        referee_data["matchesCount"] = match_count
        results.append(referee_data)
        
    return results

@router.get("/me", response_model=RefereeSchema)
def read_referee_me(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener el perfil de árbitro del usuario actual.
    """
    referee = db.query(Referee).filter(Referee.user_id == current_user.id).first()
    if not referee:
        raise HTTPException(status_code=404, detail="Perfil de árbitro no encontrado para este usuario")
    return referee


@router.post("", response_model=RefereeSchema)
def create_referee(
    *,
    db: Session = Depends(deps.get_db),
    referee_in: RefereeCreate,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Crear un perfil de árbitro.
    """
    # Si un árbitro se está registrando a sí mismo
    if current_user.role == "referee":
        existing = db.query(Referee).filter(Referee.user_id == current_user.id).first()
        if existing:
            raise HTTPException(status_code=400, detail="El usuario ya tiene un perfil de árbitro")

    referee = Referee(**referee_in.dict())
    if current_user.role == "referee":
        referee.user_id = current_user.id
        
    db.add(referee)
    db.commit()
    db.refresh(referee)
    return referee

@router.get("/{id}", response_model=RefereeSchema)
def read_referee(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener un árbitro por ID.
    """
    referee = db.query(Referee).filter(Referee.id == id).first()
    if not referee:
        raise HTTPException(status_code=404, detail="Árbitro no encontrado")
    return referee

@router.put("/{id}", response_model=RefereeSchema)
def update_referee(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    referee_in: RefereeUpdate,
    current_user: User = Depends(deps.RoleChecker(["admin", "organizer"])),
) -> Any:
    """
    Actualizar información de un árbitro. Solo Admin u Organizador.
    """
    referee = db.query(Referee).filter(Referee.id == id).first()
    if not referee:
        raise HTTPException(status_code=404, detail="Árbitro no encontrado")
    
    update_data = referee_in.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(referee, field, value)
    
    db.commit()
    db.refresh(referee)
    return referee

@router.delete("/{id}", response_model=RefereeSchema)
def delete_referee(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.RoleChecker(["admin", "organizer"])),
) -> Any:
    """
    Eliminar un árbitro. Solo Admin u Organizador.
    """
    referee = db.query(Referee).filter(Referee.id == id).first()
    if not referee:
        raise HTTPException(status_code=404, detail="Árbitro no encontrado")
    db.delete(referee)
    db.commit()
    return referee

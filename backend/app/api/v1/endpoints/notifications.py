from typing import Any, List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api import deps
from app.models.notification import Notification
from app.schemas.notification import Notification as NotificationSchema, NotificationUpdate
from app.models.user import User

router = APIRouter(redirect_slashes=False)

@router.get("", response_model=Any)
def read_notifications(
    db: Session = Depends(deps.get_db),
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Recuperar notificaciones para el usuario autenticado actual.
    """
    notifications = db.query(Notification).filter(
        Notification.user_id == current_user.id
    ).order_by(Notification.created_at.desc()).offset(skip).limit(limit).all()
    
    from fastapi.encoders import jsonable_encoder
    from app.schemas.notification import Notification as NotificationSchema
    return jsonable_encoder([NotificationSchema.model_validate(n) for n in notifications])

@router.get("/stats", response_model=Any)
def get_notification_stats(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Devuelve el conteo de notificaciones leídas y no leídas del usuario.
    Usado por el badge del sidebar y el encabezado de la página de notificaciones.
    """
    total = db.query(Notification).filter(Notification.user_id == current_user.id).count()
    unread = db.query(Notification).filter(
        Notification.user_id == current_user.id,
        Notification.is_read == False
    ).count()
    return {"total": total, "unreadCount": unread}

@router.put("/{id}/read", response_model=Any)
def mark_notification_read(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Marcar una notificación específica como leída.
    """
    notification = db.query(Notification).filter(
        Notification.id == id,
        Notification.user_id == current_user.id
    ).first()
    if not notification:
        raise HTTPException(status_code=404, detail="Notificación no encontrada")
    
    notification.is_read = True
    db.commit()
    db.refresh(notification)
    
    from fastapi.encoders import jsonable_encoder
    from app.schemas.notification import Notification as NotificationSchema
    return NotificationSchema.model_validate(notification).model_dump(mode='json')

@router.put("/read-all")
def mark_all_notifications_read(
    *,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Marcar todas las notificaciones del usuario actual como leídas.
    """
    db.query(Notification).filter(
        Notification.user_id == current_user.id,
        Notification.is_read == False
    ).update({"is_read": True}, synchronize_session=False)
    db.commit()
    return {"msg": "Todas las notificaciones han sido marcadas como leídas"}

@router.delete("")
def delete_all_notifications(
    *,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Eliminar todas las notificaciones del usuario actual.
    """
    db.query(Notification).filter(
        Notification.user_id == current_user.id
    ).delete(synchronize_session=False)
    db.commit()
    return {"msg": "Todas las notificaciones han sido eliminadas"}


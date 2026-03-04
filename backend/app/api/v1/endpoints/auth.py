from datetime import timedelta
from typing import Any
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from app.api import deps
from app.core import security
from app.core.config import settings
from app.models.user import User
from app.schemas.token import Token

from jose import jwt, JWTError
from app.schemas.user import Msg, PasswordReset, NewPassword
from app.core.email import email_service

router = APIRouter(redirect_slashes=False)

@router.post("/login/access-token", response_model=Token)
def login_access_token(
    db: Session = Depends(deps.get_db), form_data: OAuth2PasswordRequestForm = Depends()
) -> Any:
    """
    Login compatible con OAuth2 para obtener un token de acceso para futuras peticiones.
    """
    user = db.query(User).filter(User.email == form_data.username).first()
    if not user:
        raise HTTPException(status_code=400, detail="Correo o contraseña incorrectos")
    
    if not security.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Correo o contraseña incorrectos")
    
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Usuario inactivo")
        
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return {
        "access_token": security.create_access_token(
            user.id,
            expires_delta=access_token_expires,
            extra_claims={"role": user.role}   # ← rol incluido en el token
        ),
        "token_type": "bearer",
    }

@router.post("/forgot-password", response_model=Msg)
def forgot_password(
    data: PasswordReset,
    db: Session = Depends(deps.get_db),
) -> Any:
    """
    Recuperación de contraseña mediante envío de correo.
    """
    from sqlalchemy import func
    user = db.query(User).filter(func.lower(User.email) == func.lower(data.email)).first()

    if not user:
        # Práctica estándar de seguridad: no revelar si el usuario existe
        return {"msg": "Si el usuario existe, se ha enviado un correo de recuperación."}
    
    password_reset_token = security.create_access_token(
        subject=user.id, expires_delta=timedelta(hours=1)
    )
    try:
        email_service.send_password_reset_email(
            to_email=user.email, token=password_reset_token
        )
    except Exception as e:
        print(f"Error sending password reset email: {e}")
        # We still return success msg to not disclose user existence/failure status
        
    return {"msg": "Correo de recuperación enviado exitosamente"}

@router.post("/reset-password", response_model=Msg)
def reset_password(
    data: NewPassword,
    db: Session = Depends(deps.get_db),
) -> Any:
    """
    Restablecer la contraseña utilizando un token válido.
    """
    try:
        payload = jwt.decode(
            data.token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]
        )
        user_id = payload.get("sub")
    except (JWTError):
        raise HTTPException(status_code=400, detail="Token inválido o expirado")
    
    if not user_id:
        raise HTTPException(status_code=400, detail="Token inválido o expirado")
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Usuario inactivo")
        
    user.hashed_password = security.get_password_hash(data.new_password)
    db.add(user)
    db.commit()
    return {"msg": "Contraseña actualizada exitosamente"}

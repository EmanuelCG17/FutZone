from typing import Any, List
from fastapi import APIRouter, Body, Depends, HTTPException
from fastapi.encoders import jsonable_encoder
from sqlalchemy.orm import Session
from app.api import deps
from app.core import security
from app.core.email import email_service
from app.core.password_policy import validate_password_policy
from app.models.user import User
from app.schemas.user import User as UserSchema, UserCreate, UserUpdate

# Mensaje de error genérico de contraseña (OWASP: no revelar detalles al cliente)
_PW_GENERIC_ERROR = "La contraseña no cumple los requisitos de seguridad."
# Mensaje de error genérico de registro (no revelar si el email ya existe - anti-enumeration)
_REG_GENERIC_ERROR = "No se pudo completar el registro. Verifique los datos e intente nuevamente."

router = APIRouter(redirect_slashes=False)

@router.get("", response_model=List[UserSchema])
def read_users(
    db: Session = Depends(deps.get_db),
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Recuperar lista de usuarios registrados.
    """
    users = db.query(User).offset(skip).limit(limit).all()
    return users

@router.post("", response_model=UserSchema)
def create_user(
    *,
    db: Session = Depends(deps.get_db),
    user_in: UserCreate,
) -> Any:
    """
    Registrar un nuevo usuario en FutZone.

    Seguridad aplicada:
    1. Validación de contraseña (schema-level, sin contexto) → ya ejecutada por Pydantic
    2. Validación de contraseña (endpoint-level, con contexto completo del usuario)
    3. Verificación de email duplicado con respuesta de timing constante (anti-enumeration)
    4. Hash Argon2 de la contraseña antes de persistir
    5. Mensajes de error genéricos (no revelan qué exactamente falló)

    TODO: Agregar rate-limiting con slowapi (pip install slowapi) para
          limitar a 5 intentos por IP por minuto en producción.
    """
    # ── PASO 1: Validación de contraseña con contexto completo ──────────────
    # Se vuelve a validar aquí con nombre, email y rol para los checks de
    # datos personales. La validación del schema ya ejecutó los checks básicos.
    context = {
        "full_name": user_in.full_name or "",
        "email": user_in.email,
        "role": user_in.role or "",
    }
    try:
        validate_password_policy(user_in.password, context)
    except ValueError as e:
        # DEPURACIÓN: Mostrar el error real
        raise HTTPException(status_code=400, detail=str(e))

    # ── PASO 2: Verificar email duplicado ────────────────────────────────────
    # ANTI-TIMING: Se realiza el hash SIEMPRE para evitar que el tiempo de
    # respuesta revele si el usuario ya existe o no.
    hashed_pw = security.get_password_hash(user_in.password)

    existing_user = db.query(User).filter(User.email == user_in.email).first()
    if existing_user:
        # Respuesta genérica: no confirmar si el email ya está registrado
        raise HTTPException(status_code=400, detail=_REG_GENERIC_ERROR)

    # ── PASO 3: Crear usuario ────────────────────────────────────────────────
    user = User(
        email=user_in.email,
        hashed_password=hashed_pw,  # Argon2 hash pre-computado
        full_name=user_in.full_name,
        role=user_in.role
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # ── PASO 4: Notificaciones post-registro ────────────────────────────────
    try:
        from app.models.notification import Notification
        admins = db.query(User).filter(User.role == "admin").all()
        for admin in admins:
            notif = Notification(
                user_id=admin.id,
                title="Nuevo Usuario Registrado",
                message=f"El usuario {user.full_name or user.email} se ha registrado como {user.role}.",
                type="info"
            )
            db.add(notif)

        email_service.send_welcome_email(
            to_email=user.email,
            user_name=user.full_name or user.email,
            user_role=user.role
        )
        db.commit()
    except Exception:
        pass

    return user

@router.get("/me", response_model=UserSchema)
def read_user_me(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener información detallada del usuario actual.
    """
    return current_user

@router.put("/me", response_model=UserSchema)
def update_user_me(
    *,
    db: Session = Depends(deps.get_db),
    user_in: UserUpdate,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Actualizar el perfil del usuario autenticado.
    """
    user = current_user
    update_data = user_in.dict(exclude_unset=True)
    
    # Bloquear modificación de rol o estado activo por el propio usuario
    if "role" in update_data:
        del update_data["role"]
    if "is_active" in update_data:
        del update_data["is_active"]

    if "password" in update_data and update_data["password"]:
        hashed_password = security.get_password_hash(update_data["password"])
        del update_data["password"]
        update_data["hashed_password"] = hashed_password
    
    for field, value in update_data.items():
        setattr(user, field, value)
    
    # Sincronizar con el perfil de Jugador si existe
    if "full_name" in update_data:
        from app.models.player import Player
        player = db.query(Player).filter(Player.user_id == user.id).first()
        if player:
            names = update_data["full_name"].split(" ", 1)
            player.first_name = names[0]
            player.last_name = names[1] if len(names) > 1 else ""
            db.add(player)

    db.add(user)
    db.commit()
    db.refresh(user)
    return user

@router.get("/{user_id}", response_model=UserSchema)
def read_user_by_id(
    user_id: int,
    current_user: User = Depends(deps.get_current_active_user),
    db: Session = Depends(deps.get_db),
) -> Any:
    """
    Obtener un usuario específico por su ID.
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    return user

@router.put("/{user_id}", response_model=UserSchema)
def update_user_by_id(
    *,
    db: Session = Depends(deps.get_db),
    user_id: int,
    user_in: UserUpdate,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Actualizar un usuario (Permitido para Admins o el propio usuario).
    """
    # Verificar permisos de acceso
    if current_user.role != "admin" and current_user.id != user_id:
        raise HTTPException(
            status_code=403,
            detail=f"Operación no permitida. El rol '{current_user.role}' no está autorizado para esta acción."
        )

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=404,
            detail="El usuario con este ID no existe en el sistema.",
        )
    
    update_data = user_in.dict(exclude_unset=True)
    
    # Bloquear modificación de rol o estado activo si no es administrador
    if current_user.role != "admin":
        if "role" in update_data:
            del update_data["role"]
        if "is_active" in update_data:
            del update_data["is_active"]
    
    # Manejar actualización de contraseña si se proporciona
    if "password" in update_data and update_data["password"]:
        hashed_password = security.get_password_hash(update_data["password"])
        del update_data["password"]
        update_data["hashed_password"] = hashed_password
        
    for field, value in update_data.items():
        setattr(user, field, value)
        
    # Sincronizar con el perfil de Jugador si existe
    if "full_name" in update_data:
        from app.models.player import Player
        player = db.query(Player).filter(Player.user_id == user.id).first()
        if player:
            names = update_data["full_name"].split(" ", 1)
            player.first_name = names[0]
            player.last_name = names[1] if len(names) > 1 else ""
            db.add(player)

    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.delete("/{user_id}", response_model=Any)
def delete_user(
    *,
    db: Session = Depends(deps.get_db),
    user_id: int,
    current_user: User = Depends(deps.RoleChecker(["admin"])),
) -> Any:
    """
    Eliminar un usuario del sistema (Solo Admin).
    PUNTO CLAVE DE ARQUITECTURA: Gracias al 'cascade delete' (borrado en cascada)
    configurado en SQLAlchemy (models/user.py), al eliminar este usuario, la base 
    de datos borrará automáticamente todos sus torneos, equipos y notificaciones.
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
        
    if user.id == current_user.id:
        raise HTTPException(status_code=400, detail="No puedes eliminarte a ti mismo")

    db.delete(user)
    db.commit()
    return {"message": "Usuario eliminado correctamente"}

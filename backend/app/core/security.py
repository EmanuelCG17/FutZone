# --- MÓDULO DE SEGURIDAD ---
# Gestiona el hashing de contraseñas y la creación de tokens JWT.

from datetime import datetime, timedelta
from typing import Any, Union
from jose import jwt
from passlib.context import CryptContext
from app.core.config import settings

# Configuración del contexto de encriptación usando Argon2 (uno de los más seguros)
pwd_context = CryptContext(schemes=["argon2"], deprecated="auto")

def create_access_token(subject: Union[str, Any], expires_delta: timedelta = None, extra_claims: dict = None) -> str:
    """
    Genera un token de acceso JWT.
    :param subject: El identificador del usuario (generalmente el email)
    :param expires_delta: Tiempo de expiración opcional
    :param extra_claims: Campos adicionales a incluir en el payload (ej: {"role": "referee"})
    :return: Token codificado en string
    """
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode = {"exp": expire, "sub": str(subject)}
    if extra_claims:
        to_encode.update(extra_claims)
    # Codifica el token usando la SECRET_KEY y el ALGORITMO configurados
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifica si una contraseña en texto plano coincide con su hash almacenado"""
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    """Genera un hash seguro a partir de una contraseña en texto plano"""
    return pwd_context.hash(password)

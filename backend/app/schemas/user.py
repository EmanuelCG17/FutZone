from typing import Optional
from pydantic import BaseModel, EmailStr, ConfigDict, field_validator

# Shared properties
class UserBase(BaseModel):
    email: Optional[EmailStr] = None
    is_active: Optional[bool] = True
    full_name: Optional[str] = None
    role: Optional[str] = "user"

# Properties to receive via API on creation
class UserCreate(UserBase):
    email: EmailStr
    password: str

    @field_validator('password')
    @classmethod
    def password_meets_policy(cls, v: str) -> str:
        """
        Valida la contraseña contra la política de seguridad (OWASP/NIST).
        Contexto del usuario no disponible a nivel de schema; se valida
        nuevamente con contexto completo en el endpoint.
        Levanta ValueError si la contraseña no cumple los requisitos mínimos.
        """
        from app.core.password_policy import validate_password_policy
        try:
            validate_password_policy(v, {})
        except ValueError as exc:
            # Re-raise como ValueError para que Pydantic lo convierta en 422
            raise ValueError(str(exc)) from exc
        return v

# Properties to receive via API on update
class UserUpdate(UserBase):
    password: Optional[str] = None

class UserInDBBase(UserBase):
    id: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)

# Additional properties to return via API
class User(UserInDBBase):
    pass

# Additional properties stored in DB
class UserInDB(UserInDBBase):
    hashed_password: str

class Msg(BaseModel):
    msg: str

class PasswordReset(BaseModel):
    email: EmailStr

class NewPassword(BaseModel):
    token: str
    new_password: str

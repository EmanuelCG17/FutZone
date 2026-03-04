from sqlalchemy import Boolean, Column, Integer, String
from sqlalchemy.orm import relationship
from app.db.base import Base

class User(Base):
    """
    Modelo que representa a un usuario del sistema FutZone.
    Contiene credenciales básicas y roles.
    """
    __tablename__ = "usuarios"

    # Definición de columnas. 'primary_key=True' indica que es el identificador único.
    id = Column(Integer, primary_key=True, index=True)
    # unique=True garantiza que no haya dos correos iguales en la base de datos.
    email = Column(String(255), unique=True, index=True, nullable=False)
    full_name = Column("nombre_completo", String(255), nullable=True)
    hashed_password = Column("contrasena_hash", String(255), nullable=False)
    role = Column("rol", String(50), nullable=False, default="user")
    is_active = Column("activo", Boolean, default=True)

    # Relaciones (Relationships)
    # cascade="all, delete-orphan": CLAVE PARA LA INTEGRIDAD REFERENCIAL.
    # Si se elimina un registro de la tabla 'usuarios', SQLAlchemy automáticamente
    # eliminará todos sus registros dependientes en otras tablas (Notificaciones, 
    # Equipos, Torneos organizados, etc.) para evitar el error "IntegrityError".
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")
    player = relationship("Player", back_populates="user", cascade="all, delete-orphan", uselist=False)
    team = relationship("Team", back_populates="user", cascade="all, delete-orphan", uselist=False)
    referee = relationship("Referee", back_populates="user", cascade="all, delete-orphan", uselist=False)
    tournaments = relationship("Tournament", back_populates="organizer", cascade="all, delete-orphan")

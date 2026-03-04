from sqlalchemy import Column, Integer, String, ForeignKey
from sqlalchemy.orm import relationship
from app.db.base import Base

class Referee(Base):
    """
    Representa a un árbitro en el sistema FutZone.
    Un árbitro puede ser asignado a uno o más partidos.
    """
    __tablename__ = "arbitros"

    id = Column(Integer, primary_key=True, index=True)
    name = Column("nombre", String(255), nullable=False)
    license_number = Column("numero_licencia", String(100), nullable=True)
    email = Column("email", String(255), nullable=True)
    phone = Column("telefono", String(50), nullable=True)
    user_id = Column("usuario_id", Integer, ForeignKey("usuarios.id"), nullable=True)

    # Relaciones
    user = relationship("User", back_populates="referee")
    matches = relationship("Match", back_populates="referee")

from sqlalchemy import Column, Integer, String, ForeignKey
from sqlalchemy.orm import relationship
from app.db.base import Base

class Player(Base):
    """
    Modelo que representa a un jugador en la plataforma.
    Se vincula con un usuario y opcionalmente con un equipo.
    """
    __tablename__ = "jugadores"

    id = Column(Integer, primary_key=True, index=True)
    first_name = Column("nombre", String(255), nullable=True)
    last_name = Column("apellido", String(255), nullable=True)
    position = Column("posicion", String(100), nullable=True)
    number = Column("numero", Integer, nullable=True)
    team_id = Column("equipo_id", Integer, ForeignKey("equipos.id"), nullable=True)
    user_id = Column("usuario_id", Integer, ForeignKey("usuarios.id"), nullable=True)

    # Relationships
    team = relationship("Team", back_populates="players")
    user = relationship("User", back_populates="player")
    
    # Cascades for events and applications
    goals = relationship("Goal", back_populates="player", cascade="all, delete-orphan")
    cards = relationship("Card", back_populates="player", cascade="all, delete-orphan")
    match_participations = relationship("MatchPlayer", back_populates="player", cascade="all, delete-orphan")
    applications = relationship("PlayerApplication", back_populates="player", cascade="all, delete-orphan")

    @property
    def full_name(self) -> str:
        return f"{self.first_name or ''} {self.last_name or ''}".strip() or "Sin Nombre"

    @property
    def team_name(self) -> str:
        return self.team.name if self.team else "Agente Libre"

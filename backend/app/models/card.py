from sqlalchemy import Column, Integer, String, ForeignKey, SmallInteger
from sqlalchemy.orm import relationship
from app.db.base import Base

class Card(Base):
    """
    Representa una tarjeta (amarilla o roja) recibida durante un partido.
    Se vincula con un partido, un jugador y un equipo.
    """
    __tablename__ = "tarjetas"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column("partido_id", Integer, ForeignKey("partidos.id"), nullable=False)
    player_id = Column("jugador_id", Integer, ForeignKey("jugadores.id"), nullable=False)
    team_id = Column("equipo_id", Integer, ForeignKey("equipos.id"), nullable=False)
    minute = Column("minuto", Integer, nullable=True)
    type = Column("tipo", String(20), nullable=False) # yellow (amarilla), red (roja)

    # Relaciones
    match = relationship("Match", back_populates="cards")
    player = relationship("Player", back_populates="cards")
    team = relationship("Team", back_populates="cards")

    @property
    def player_name(self) -> str:
        """Retorna el nombre completo del jugador amonestado/expulsado."""
        if self.player:
            return f"{self.player.first_name} {self.player.last_name}"
        return "Desconocido"

    @property
    def team_name(self) -> str:
        """Retorna el nombre del equipo del jugador sancionado."""
        if self.team:
            return self.team.name
        return "Desconocido"

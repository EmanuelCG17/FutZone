from sqlalchemy import Column, Integer, String, ForeignKey
from sqlalchemy.orm import relationship
from app.db.base import Base

class Goal(Base):
    """
    Representa un gol marcado en un partido.
    Se vincula con un partido, un jugador y un equipo.
    """
    __tablename__ = "goles"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column("partido_id", Integer, ForeignKey("partidos.id"), nullable=False)
    player_id = Column("jugador_id", Integer, ForeignKey("jugadores.id"), nullable=False)
    team_id = Column("equipo_id", Integer, ForeignKey("equipos.id"), nullable=False)
    minute = Column("minuto", Integer, nullable=True)
    type = Column("tipo", String(50), default="normal") # normal, penalty (penalti), own_goal (autogol)

    # Relaciones
    match = relationship("Match", back_populates="goals")
    player = relationship("Player", back_populates="goals")
    team = relationship("Team", back_populates="goals")

    @property
    def player_name(self) -> str:
        """Retorna el nombre completo del jugador que marcó el gol."""
        if self.player:
            return f"{self.player.first_name} {self.player.last_name}"
        return "Desconocido"

    @property
    def team_name(self) -> str:
        if self.team:
            return self.team.name
        return "Desconocido"

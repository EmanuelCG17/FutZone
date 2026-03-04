from sqlalchemy import Column, Integer, ForeignKey
from sqlalchemy.orm import relationship
from app.db.base import Base

class MatchPlayer(Base):
    """
    Registra la participación de un jugador en un partido específico.
    Se utiliza para el control de plantilla por partido.
    """
    __tablename__ = "partidos_jugadores"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column("partido_id", Integer, ForeignKey("partidos.id"), nullable=False)
    player_id = Column("jugador_id", Integer, ForeignKey("jugadores.id"), nullable=False)
    team_id = Column("equipo_id", Integer, ForeignKey("equipos.id"), nullable=False)

    # Relaciones
    match = relationship("Match")
    player = relationship("Player", back_populates="match_participations")
    team = relationship("Team", back_populates="match_participations")

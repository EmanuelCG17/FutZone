from sqlalchemy import Column, Integer, String, Date, Time, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.db.base import Base

class Match(Base):
    """
    Representa un partido de fútbol dentro de un torneo.
    Contiene información de equipos, árbitro, sede, resultado y estado.
    """
    __tablename__ = "partidos"

    id = Column(Integer, primary_key=True, index=True)
    # Llaves foráneas (ForeignKeys) que enlazan este partido con un torneo específico,
    # dos equipos (local y visitante) y un árbitro.
    tournament_id = Column("torneo_id", Integer, ForeignKey("torneos.id"), nullable=False)
    home_team_id = Column("equipo_local_id", Integer, ForeignKey("equipos.id"), nullable=False)
    away_team_id = Column("equipo_visitante_id", Integer, ForeignKey("equipos.id"), nullable=False)
    referee_id = Column("arbitro_id", Integer, ForeignKey("arbitros.id"), nullable=True)
    
    date = Column("fecha", Date, nullable=True)
    time = Column("hora", Time, nullable=True)
    venue = Column("sede", String(255), nullable=True)
    
    home_score = Column("goles_local", Integer, default=0)
    away_score = Column("goles_visitante", Integer, default=0)
    
    status = Column("estado", String(50), default="scheduled") # scheduled (programado), played (jugado), suspended (suspendido)
    matchday = Column("jornada", Integer, default=1)
    observations = Column("observaciones", Text, nullable=True)

    # Relaciones con otros modelos
    # Permiten navegar la base de datos como objetos (ej: un_partido.home_team.name)
    tournament = relationship("Tournament", back_populates="matches")
    home_team = relationship("Team", foreign_keys=[home_team_id], back_populates="home_matches")
    away_team = relationship("Team", foreign_keys=[away_team_id], back_populates="away_matches")
    referee = relationship("Referee", back_populates="matches")
    
    # New relationships for events
    goals = relationship("Goal", back_populates="match", cascade="all, delete-orphan")
    cards = relationship("Card", back_populates="match", cascade="all, delete-orphan")

    @property
    def home_team_name(self) -> str:
        """Retorna el nombre del equipo local."""
        return self.home_team.name if self.home_team else "Equipo A"

    @property
    def away_team_name(self) -> str:
        """Retorna el nombre del equipo visitante."""
        return self.away_team.name if self.away_team else "Equipo B"

    @property
    def tournament_name(self) -> str:
        """Retorna el nombre del torneo al que pertenece el partido."""
        return self.tournament.name if self.tournament else "Torneo"

    @property
    def referee_name(self) -> str:
        """Retorna el nombre del árbitro asignado."""
        return self.referee.name if self.referee else "Sin asignar"

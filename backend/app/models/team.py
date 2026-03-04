from sqlalchemy import Column, Integer, String, ForeignKey
from sqlalchemy.orm import relationship
from app.db.base import Base

class Team(Base):
    """
    Modelo que representa a un equipo de fútbol.
    Un equipo tiene múltiples jugadores y participa en torneos.
    """
    __tablename__ = "equipos"

    id = Column(Integer, primary_key=True, index=True)
    name = Column("nombre", String(255), nullable=False)
    user_id = Column("usuario_id", Integer, ForeignKey("usuarios.id"), nullable=True)

    # Relaciones
    user = relationship("User", back_populates="team")
    players = relationship("Player", back_populates="team")
    team_tournaments = relationship("TeamTournament", back_populates="team", cascade="all, delete-orphan")
    
    # Cascades for events and applications
    goals = relationship("Goal", back_populates="team", cascade="all, delete-orphan")
    cards = relationship("Card", back_populates="team", cascade="all, delete-orphan")
    match_participations = relationship("MatchPlayer", back_populates="team", cascade="all, delete-orphan")
    applications = relationship("PlayerApplication", back_populates="team", cascade="all, delete-orphan")
    
    # Matches as home and away
    home_matches = relationship("Match", foreign_keys="[Match.home_team_id]", back_populates="home_team", cascade="all, delete-orphan")
    away_matches = relationship("Match", foreign_keys="[Match.away_team_id]", back_populates="away_team", cascade="all, delete-orphan")
    
    @property
    def tournaments(self):
        """Obtiene la lista de torneos en los que este equipo está inscrito."""
        return [tt.tournament for tt in self.team_tournaments]

from sqlalchemy import Column, Integer, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from app.db.base import Base

class TeamTournament(Base):
    """Junction table for many-to-many relationship between teams and tournaments"""
    __tablename__ = "equipos_torneos"

    id = Column(Integer, primary_key=True, index=True)
    team_id = Column("equipo_id", Integer, ForeignKey("equipos.id"), nullable=False)
    tournament_id = Column("torneo_id", Integer, ForeignKey("torneos.id"), nullable=False)
    registration_date = Column("fecha_inscripcion", DateTime, default=datetime.utcnow)

    # Relationships
    team = relationship("Team", back_populates="team_tournaments")
    tournament = relationship("Tournament", back_populates="team_tournaments")

    # Ensure a team can only be registered once per tournament
    __table_args__ = (
        {'mysql_charset': 'utf8mb4'},
    )

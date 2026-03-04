from datetime import datetime
from sqlalchemy import Column, Integer, String, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from app.db.base import Base

class PlayerApplication(Base):
    __tablename__ = "postulaciones_jugadores"

    id = Column(Integer, primary_key=True, index=True)
    player_id = Column("jugador_id", Integer, ForeignKey("jugadores.id"), nullable=False)
    team_id = Column("equipo_id", Integer, ForeignKey("equipos.id"), nullable=False)
    video_link = Column("link_video", String(500), nullable=True)
    weight = Column("peso", String(50), nullable=True)
    height = Column("estatura", String(50), nullable=True)
    preferred_foot = Column("pie_habil", String(20), nullable=True)
    position = Column("posicion", String(100), nullable=True)
    career_history = Column("trayectoria", String(1000), nullable=True)
    status = Column("estado", String(50), default="pending") # pending, accepted, rejected
    created_at = Column("fecha_creacion", DateTime, default=datetime.utcnow)

    # Relationships
    player = relationship("Player", back_populates="applications")
    team = relationship("Team", back_populates="applications")

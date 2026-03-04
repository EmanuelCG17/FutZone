from sqlalchemy import Column, Integer, String, Date, ForeignKey
from sqlalchemy.orm import relationship
from app.db.base import Base

class Tournament(Base):
    """
    Modelo SQLAlchemy para la tabla 'torneos'.
    Define la estructura de datos que se guardará en MySQL.
    """
    __tablename__ = "torneos"

    id = Column(Integer, primary_key=True, index=True)
    name = Column("nombre", String(255), nullable=False)
    start_date = Column("fecha_inicio", Date, nullable=True)
    end_date = Column("fecha_fin", Date, nullable=True)
    type = Column("tipo", String(100), nullable=True)
    status = Column("estado", String(50), nullable=True, default="planned")
    organizer_id = Column("organizador_id", Integer, ForeignKey("usuarios.id"), nullable=True)

    # Relaciones (Relationships)
    # Establece cómo se conecta esta tabla con otras mediante llaves foráneas.
    organizer = relationship("User", back_populates="tournaments")
    
    # cascade="all, delete-orphan": Es una medida de seguridad y limpieza.
    # Si se borra un Torneo, se borrarán automáticamente todas sus inscripciones (TeamTournament)
    # y partidos (Match) asociados. Previene datos "huérfanos".
    team_tournaments = relationship("TeamTournament", back_populates="tournament", cascade="all, delete-orphan")
    matches = relationship("Match", back_populates="tournament", cascade="all, delete-orphan")
    
    @property
    def teams(self):
        """Propiedad virtual para obtener la lista de equipos inscritos de forma más fácil."""
        return [tt.team for tt in self.team_tournaments]

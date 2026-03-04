# Importar la base declarativa de SQLAlchemy
from sqlalchemy.ext.declarative import declarative_base

# Clase base para todos los modelos del sistema
Base = declarative_base()

# Importar modelos aquí para que Base.metadata los reconozca al crear la BD
from app.models.goal import Goal
from app.models.card import Card
from app.models.match_player import MatchPlayer

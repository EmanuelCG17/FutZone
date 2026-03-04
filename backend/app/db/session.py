from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.core.config import settings

# Motor de base de datos - echo=True para ver los logs de SQL en la terminal
engine = create_engine(settings.SQLALCHEMY_DATABASE_URI, echo=True)

# Factoría de sesiones locales para interactuar con la BD
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

import os
from pydantic_settings import BaseSettings

# Railway compatibility: automatically use MYSQL_URL if present, adapting it for PyMySQL
railway_db = os.environ.get("MYSQL_URL")
default_db = railway_db.replace("mysql://", "mysql+pymysql://") if railway_db else "mysql+pymysql://emanuel:1035974144Ec@localhost:3306/futzone"

class Settings(BaseSettings):
    """
    Configuración global de la aplicación FutZone.
    Utiliza pydantic-settings para cargar valores desde variables de entorno.
    """
    PROJECT_NAME: str = "FutZone API"
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = "YOUR_SECRET_KEY_HERE_CHANGE_IN_PRODUCTION"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 Horas
    SQLALCHEMY_DATABASE_URI: str = default_db

    # Configuración de SMTP para correos
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = "avisosfutzone@gmail.com"
    SMTP_PASSWORD: str = "zfgnuerikwvpafvk"

    class Config:
        case_sensitive = True
        env_file = ".env" # Carga variables desde el archivo .env

settings = Settings()

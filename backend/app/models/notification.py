from datetime import datetime
from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Boolean
from sqlalchemy.orm import relationship
from app.db.base import Base

class Notification(Base):
    __tablename__ = "notificaciones"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column("usuario_id", Integer, ForeignKey("usuarios.id"), nullable=False)
    title = Column("titulo", String(255), nullable=False)
    message = Column("mensaje", String(500), nullable=False)
    type = Column("tipo", String(50), default="info") # info, success, warning, error
    is_read = Column("leido", Boolean, default=False)
    created_at = Column("fecha_creacion", DateTime, default=datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="notifications")

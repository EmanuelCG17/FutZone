from typing import Optional
from pydantic import BaseModel
from datetime import datetime

class PlayerApplicationBase(BaseModel):
    team_id: int
    video_link: Optional[str] = None
    weight: Optional[str] = None
    height: Optional[str] = None
    preferred_foot: Optional[str] = None
    position: Optional[str] = None
    career_history: Optional[str] = None

class PlayerApplicationCreate(PlayerApplicationBase):
    pass

class PlayerApplicationUpdate(BaseModel):
    status: str # accepted, rejected

class PlayerApplicationInDBBase(PlayerApplicationBase):
    id: int
    player_id: int
    status: str
    created_at: datetime

    class Config:
        from_attributes = True

class PlayerApplication(PlayerApplicationInDBBase):
    player_name: Optional[str] = None
    team_name: Optional[str] = None

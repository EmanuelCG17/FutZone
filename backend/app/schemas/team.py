from typing import Optional, List
from pydantic import BaseModel, validator

class TournamentBasic(BaseModel):
    """Basic tournament info for team response"""
    id: int
    name: str
    
    class Config:
        from_attributes = True

class TeamBase(BaseModel):
    name: Optional[str] = None

class TeamCreate(TeamBase):
    name: str
    tournament_id: Optional[int] = None  # Optional initial tournament enrollment

class TeamUpdate(TeamBase):
    tournament_id: Optional[int] = None

class TeamInDBBase(TeamBase):
    id: Optional[int] = None
    user_id: Optional[int] = None
    tournament_id: Optional[int] = None  # Keep for backward compatibility during migration
    tournaments: List[TournamentBasic] = []  # List of enrolled tournaments

    class Config:
        from_attributes = True

class Team(TeamInDBBase):
    pass

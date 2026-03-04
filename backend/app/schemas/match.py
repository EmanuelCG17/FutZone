from typing import Optional, List, Any
from pydantic import BaseModel, field_validator, ConfigDict
import datetime

# Shared properties
class MatchBase(BaseModel):
    tournament_id: Optional[int] = None
    home_team_id: Optional[int] = None
    away_team_id: Optional[int] = None
    referee_id: Optional[int] = None
    date: Optional[datetime.date] = None
    time: Optional[datetime.time] = None
    venue: Optional[str] = None
    home_score: Optional[int] = 0
    away_score: Optional[int] = 0
    status: Optional[str] = "scheduled"
    matchday: Optional[int] = 1
    observations: Optional[str] = None

    @field_validator('venue', 'observations', mode='before')
    @classmethod
    def empty_str_to_none(cls, v: Any) -> Any:
        if v == '' or v is None:
            return None
        return v

# Properties to receive on Match creation
class MatchCreate(MatchBase):
    tournament_id: int
    home_team_id: int
    away_team_id: int

from typing import List
from app.schemas.goal import GoalBase, Goal
from app.schemas.card import CardBase, Card

# Properties to receive on Match update
class MatchUpdate(MatchBase):
    goals: Optional[List[GoalBase]] = None
    cards: Optional[List[CardBase]] = None
    players: Optional[List[int]] = None # List of player IDs who played


# Properties shared by models stored in DB
class MatchInDBBase(MatchBase):
    id: int

    model_config = ConfigDict(from_attributes=True)

# Properties to return to client
class Match(MatchInDBBase):
    home_team_name: Optional[str] = None
    away_team_name: Optional[str] = None
    tournament_name: Optional[str] = None
    referee_name: Optional[str] = None
    goals: List[Goal] = []
    cards: List[Card] = []

    model_config = ConfigDict(from_attributes=True)

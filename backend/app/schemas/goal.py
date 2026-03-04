from typing import Optional
from pydantic import BaseModel, ConfigDict

class GoalBase(BaseModel):
    player_id: int
    team_id: int
    minute: Optional[int] = None
    type: Optional[str] = "normal"

class GoalCreate(GoalBase):
    match_id: int

class GoalUpdate(GoalBase):
    pass

class GoalInDBBase(GoalBase):
    id: int
    match_id: int

    model_config = ConfigDict(from_attributes=True)

class Goal(GoalInDBBase):
    player_name: Optional[str] = None
    team_name: Optional[str] = None

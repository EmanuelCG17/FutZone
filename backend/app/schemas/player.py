from typing import Optional
from pydantic import BaseModel, ConfigDict

class PlayerBase(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    position: Optional[str] = None
    number: Optional[int] = None

class PlayerCreate(PlayerBase):
    first_name: str
    team_id: Optional[int] = None

class PlayerUpdate(PlayerBase):
    pass

class PlayerInDBBase(PlayerBase):
    id: Optional[int] = None
    user_id: Optional[int] = None
    team_id: Optional[int] = None
    full_name: Optional[str] = None
    team_name: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class Player(PlayerInDBBase):
    pass

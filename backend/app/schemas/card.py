from typing import Optional
from pydantic import BaseModel, ConfigDict

class CardBase(BaseModel):
    player_id: int
    team_id: int
    minute: Optional[int] = None
    type: str # yellow, red

class CardCreate(CardBase):
    match_id: int

class CardUpdate(CardBase):
    pass

class CardInDBBase(CardBase):
    id: int
    match_id: int

    model_config = ConfigDict(from_attributes=True)

class Card(CardInDBBase):
    player_name: Optional[str] = None
    team_name: Optional[str] = None

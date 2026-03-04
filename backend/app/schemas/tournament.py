from typing import Optional
from datetime import date
from pydantic import BaseModel, ConfigDict

class TournamentBase(BaseModel):
    name: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    type: Optional[str] = None
    status: Optional[str] = "planned"

class TournamentCreate(TournamentBase):
    name: str

class TournamentUpdate(TournamentBase):
    pass

class TournamentInDBBase(TournamentBase):
    id: Optional[int] = None
    organizer_id: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)

class Tournament(TournamentInDBBase):
    pass

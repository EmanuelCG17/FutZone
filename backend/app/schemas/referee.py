from typing import Optional
from pydantic import BaseModel, validator

class RefereeBase(BaseModel):
    name: Optional[str] = None
    license_number: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    
    @validator('license_number', 'email', 'phone', pre=True)
    def empty_str_to_none(cls, v):
        if v == '' or v is None:
            return None
        return v

class RefereeCreate(RefereeBase):
    name: str

class RefereeUpdate(RefereeBase):
    pass

class RefereeInDBBase(RefereeBase):
    id: Optional[int] = None

    class Config:
        from_attributes = True

class Referee(RefereeInDBBase):
    matchesCount: Optional[int] = 0

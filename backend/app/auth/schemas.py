import uuid

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.auth.models import Role

from datetime import datetime

class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    first_name: str = Field(min_length=2, max_length=75)
    last_name: str = Field(min_length=2, max_length=75)
    email: EmailStr
    phone: str = Field(pattern=r"^[0-9]{8}$")
    password: str = Field(min_length=12, max_length=128)


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)



class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    first_name: str
    last_name: str
    email: str
    phone: str
    role: Role
    must_change_password: bool
    mfa_enabled: bool        
    created_at: datetime


class MfaCodeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: str = Field(pattern=r"^[0-9]{6}$")



class ChangePasswordRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=12, max_length=128)



class UpdateProfileRequest(BaseModel):
    # Only these fields can be changed. Name and role are view-only (FR-05):
    # sending them is rejected because of extra="forbid".
    model_config = ConfigDict(extra="forbid")

    email: EmailStr | None = None
    phone: str | None = Field(default=None, pattern=r"^[0-9]{8}$")
    current_password: str | None = Field(default=None, min_length=1, max_length=128)
import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from app.auth.models import Role


class StaffCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    first_name: str = Field(min_length=2, max_length=75)
    last_name: str = Field(min_length=2, max_length=75)
    email: EmailStr
    phone: str = Field(pattern=r"^[0-9]{8}$")
    role: Role = Role.employee  # FR-03: the admin chooses the role

    @field_validator("role")
    @classmethod
    def staff_roles_only(cls, value: Role) -> Role:
        # Staff accounts can only be employees or admins, never citizens
        if value not in (Role.employee, Role.admin):
            raise ValueError("Role must be employee or admin.")
        return value


class StaffOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    first_name: str
    last_name: str
    email: str
    phone: str
    role: Role
    is_active: bool
    mfa_enabled: bool
    created_at: datetime


class StaffCreatedResponse(BaseModel):
    user: StaffOut
    temporary_password: str
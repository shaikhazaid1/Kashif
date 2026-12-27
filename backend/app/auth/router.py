from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit import service as audit
from app.auth.cookies import clear_auth_cookies, set_access_cookie, set_mfa_cookie
from app.auth.dependencies import get_current_user
from app.auth.lockout import is_locked, register_failure, register_success
from app.auth.models import Role, User
from app.auth.schemas import (
    ChangePasswordRequest, LoginRequest, RegisterRequest, UpdateProfileRequest, UserOut,
)
from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.security import DUMMY_HASH, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])

STAFF_ROLES = {Role.employee, Role.admin}


def invalid_credentials() -> HTTPException:
    return HTTPException(status_code=401, detail="Invalid email or password.")


#########################(/register)#########################

@router.post("/register", response_model=UserOut, status_code=201)
@limiter.limit("5/hour")
def register(request: Request, data: RegisterRequest, db: Session = Depends(get_db)):
    email = data.email.lower()

    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        raise HTTPException(status_code=409, detail="This email is already registered.")

    user = User(
        first_name=data.first_name,
        last_name=data.last_name,
        email=email,
        phone=f"+973{data.phone}",
        password_hash=hash_password(data.password),
        role=Role.citizen,
    )
    db.add(user)
    db.commit()
    return user


#########################(/login)#########################

@router.post("/login")
@limiter.limit("5/minute")
def login(
    request: Request,
    data: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    email = data.email.lower()
    user = db.scalar(select(User).where(User.email == email))

    if user is None or is_locked(user):
        verify_password(data.password, DUMMY_HASH)
        reason = "unknown email" if user is None else "account locked"
        audit.record(db, audit.LOGIN_FAILED, request, user=user, actor_email=email, details={"reason": reason})
        raise invalid_credentials()

    if not verify_password(data.password, user.password_hash):
        register_failure(user, db)
        audit.record(db, audit.LOGIN_FAILED, request, user=user, details={"reason": "wrong password"})
        raise invalid_credentials()

    if not user.is_active:
        audit.record(db, audit.LOGIN_FAILED, request, user=user, details={"reason": "account disabled"})
        raise invalid_credentials()

    if user.role in STAFF_ROLES:
        set_mfa_cookie(response, user)
        return {"mfa_required": True, "mfa_setup_required": not user.mfa_enabled}

    register_success(user, db)
    audit.record(db, audit.LOGIN_SUCCESS, request, user=user)
    set_access_cookie(response, user)
    return {"mfa_required": False, "role": user.role}


#########################(/me)#########################

@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return current_user


@router.patch("/me", response_model=UserOut)
@limiter.limit("5/minute")
def update_me(
    request: Request,
    response: Response,
    data: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    changed = []

    if data.email is not None:
        new_email = data.email.lower()
        if new_email != current_user.email:
            # The email is the sign-in name, so changing it needs the current password
            if not data.current_password:
                raise HTTPException(
                    status_code=400,
                    detail="Please enter your current password to change your email.",
                )
            if not verify_password(data.current_password, current_user.password_hash):
                raise HTTPException(status_code=400, detail="Current password is incorrect.")

            taken = db.scalar(select(User).where(User.email == new_email, User.id != current_user.id))
            if taken:
                raise HTTPException(status_code=409, detail="This email is already registered.")
            current_user.email = new_email
            changed.append("email")

    if data.phone is not None:
        new_phone = f"+973{data.phone}"
        if new_phone != current_user.phone:
            current_user.phone = new_phone
            changed.append("phone")

    db.commit()
    if changed:
        audit.record(db, audit.PROFILE_UPDATED, request, user=current_user, details={"changed": changed})
    return current_user


#########################(/logout)#########################

@router.post("/logout", status_code=204)
def logout(response: Response):
    clear_auth_cookies(response)


#########################(/change password)#########################

@router.post("/change-password", status_code=204)
@limiter.limit("5/minute")
def change_password(
    request: Request,
    data: ChangePasswordRequest,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(data.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")

    if verify_password(data.new_password, current_user.password_hash):
        raise HTTPException(
            status_code=400,
            detail="New password must be different from the current one.",
        )

    current_user.password_hash = hash_password(data.new_password)
    current_user.must_change_password = False
    db.commit()

    audit.record(db, audit.PASSWORD_CHANGED, request, user=current_user)
    set_access_cookie(response, current_user)
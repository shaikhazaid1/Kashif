import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi.errors import RateLimitExceeded
from sqlalchemy import text

# Every model is imported so SQLAlchemy can connect their relationships
from app.analysis import models as analysis_models  # noqa: F401
from app.audit import models as audit_models  # noqa: F401
from app.auth import models  # noqa: F401
from app.blocking import models as blocking_models  # noqa: F401
from app.investigation import models as investigation_models  # noqa: F401
from app.notifications import models as notification_models  # noqa: F401

from app.admin.router import router as admin_router
from app.analysis.router import router as links_router
from app.audit.router import router as audit_router
from app.auth.mfa_router import router as mfa_router
from app.auth.router import router as auth_router
from app.blocking.router import router as blocking_router
from app.core.database import engine
from app.core.rate_limit import limiter, rate_limit_exceeded_handler
from app.investigation.router import router as cases_router
from app.investigation.summary_router import router as case_summary_router
from app.notifications.router import router as notifications_router
from app.reports.router import router as reports_router

# The tables are created by app.core.init_db (the "db-init" service), not here:
# the backend's database account is not allowed to create or change tables (SR-07).

app = FastAPI(title="Kashif API")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, rate_limit_exceeded_handler)

app.include_router(auth_router)
app.include_router(mfa_router)
app.include_router(admin_router)
app.include_router(links_router)
app.include_router(reports_router)
app.include_router(cases_router)
app.include_router(case_summary_router)
app.include_router(blocking_router)
app.include_router(audit_router)
app.include_router(notifications_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        db_status = "ok"
    except Exception:
        db_status = "unavailable"
    return {"status": "ok", "service": "kashif-backend", "database": db_status}
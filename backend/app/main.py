import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from slowapi.errors import RateLimitExceeded
from app.analysis.router import router as links_router
from app.investigation import models as investigation_models  # noqa: F401
from app.investigation.router import router as cases_router
from app.audit import models as audit_models  # noqa: F401
from app.audit.router import router as audit_router


from app.auth import models  # noqa: F401
from app.analysis import models as analysis_models  # noqa: F401
from app.reports.router import router as reports_router
from app.auth.router import router as auth_router
from app.auth.mfa_router import router as mfa_router
from app.core.database import Base, engine
from app.core.rate_limit import limiter, rate_limit_exceeded_handler
from app.admin.router import router as admin_router
from app.notifications import models as notification_models  # noqa: F401
from app.notifications.router import router as notifications_router
from app.investigation.summary_router import router as case_summary_router
from app.blocking import models as blocking_models  # noqa: F401
from app.blocking.router import router as blocking_router



@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="Kashif API", lifespan=lifespan)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, rate_limit_exceeded_handler)
app.include_router(auth_router)
app.include_router(mfa_router)
app.include_router(admin_router)
app.include_router(links_router)
app.include_router(reports_router)
app.include_router(cases_router)
app.include_router(audit_router)
app.include_router(notifications_router)
app.include_router(case_summary_router)
app.include_router(blocking_router)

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
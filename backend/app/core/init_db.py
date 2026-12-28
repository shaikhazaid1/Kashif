"""
Prepares the database before the backend starts (SR-07, least privilege).

Runs once with the owner account (kashif_admin). It creates the tables, then creates
the limited account the backend uses (kashif_app) and gives it only what it needs.
The backend itself never receives the owner's password.

Run with: python -m app.core.init_db
"""
import os
import re

from sqlalchemy import text

# Import every model so create_all knows about all the tables
from app.analysis import models as _analysis  # noqa: F401
from app.audit import models as _audit  # noqa: F401
from app.auth import models as _auth  # noqa: F401
from app.blocking import models as _blocking  # noqa: F401
from app.investigation import models as _investigation  # noqa: F401
from app.notifications import models as _notifications  # noqa: F401
from app.reports import models as _reports  # noqa: F401
from app.core.database import Base, engine

APP_USER = os.environ["APP_DB_USER"]
APP_PASSWORD = os.environ["APP_DB_PASSWORD"]
DB_NAME = os.environ["POSTGRES_DB"]

# Names are put directly into SQL, so only allow simple, safe names
SAFE_NAME = re.compile(r"[a-z_][a-z0-9_]{0,62}")


def main() -> None:
    for name in (APP_USER, DB_NAME):
        if not SAFE_NAME.fullmatch(name):
            raise SystemExit(f"Unsafe database name: {name!r}")
    if len(APP_PASSWORD) < 16:
        raise SystemExit("APP_DB_PASSWORD must be at least 16 characters.")

    Base.metadata.create_all(bind=engine)

    # A password cannot be a query parameter in CREATE ROLE, so escape quotes instead
    password = APP_PASSWORD.replace("'", "''")

    with engine.begin() as conn:
        exists = conn.scalar(text("SELECT 1 FROM pg_roles WHERE rolname = :name"), {"name": APP_USER})
        verb = "ALTER" if exists else "CREATE"
        conn.execute(text(f"{verb} ROLE {APP_USER} WITH LOGIN PASSWORD '{password}' "
                          "NOSUPERUSER NOCREATEDB NOCREATEROLE"))

        # Ordinary tables: read and write data, but never change the structure
        conn.execute(text(f"GRANT CONNECT ON DATABASE {DB_NAME} TO {APP_USER}"))
        conn.execute(text(f"GRANT USAGE ON SCHEMA public TO {APP_USER}"))
        conn.execute(text(f"GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO {APP_USER}"))
        conn.execute(text(f"GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO {APP_USER}"))

        # SR-09: the audit log is append-only. The backend can add entries and read them,
        # but cannot change or delete them, even if it is compromised.
        conn.execute(text(f"REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM {APP_USER}"))

    print(f"Database ready. The backend connects as '{APP_USER}' with limited permissions.")


if __name__ == "__main__":
    main()
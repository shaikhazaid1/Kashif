import asyncio
from contextlib import asynccontextmanager
from app.checks.threat_feeds import download_feeds, feeds_are_old, threat_feeds
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from app.analyse import analyse_link
from app.core.ssrf_guard import UnsafeURLError

ANALYSIS_TIMEOUT_SECONDS = 25

REFRESH_EVERY_HOURS = 6


async def keep_feeds_updated() -> None:
    """Runs in the background for as long as the service is running."""
    while True:
        try:
            if feeds_are_old():
                results = await asyncio.to_thread(download_feeds)
                print(f"Threat feeds downloaded: {results}")
            await asyncio.to_thread(threat_feeds.load)
            print(f"Threat feeds loaded: {len(threat_feeds.urls)} links, {len(threat_feeds.hosts)} websites")
        except Exception as error:  # never let a feed problem stop the service
            print(f"Threat feed refresh failed: {error}")
        await asyncio.sleep(REFRESH_EVERY_HOURS * 3600)


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(keep_feeds_updated())
    yield
    task.cancel()


# No /docs page: this service is internal and should not describe itself to anyone
app = FastAPI(
    title="Kashif Link Analyzer",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
    lifespan=lifespan,
)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "kashif-analyzer",
        "threat_feed_links": len(threat_feeds.urls),
    }



class AnalyseRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")  # reject unexpected fields, like the backend does
    url: str = Field(min_length=1, max_length=2048)


@app.post("/analyse")
async def analyse(data: AnalyseRequest):
    try:
        return await asyncio.wait_for(analyse_link(data.url), timeout=ANALYSIS_TIMEOUT_SECONDS)
    except UnsafeURLError as error:
        # Our own messages, written for users: safe to show
        raise HTTPException(status_code=400, detail=str(error))
    except TimeoutError:
        raise HTTPException(status_code=504, detail="The analysis took too long. Please try again.")
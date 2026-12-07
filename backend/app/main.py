from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.session import engine, get_db

from app.routers import auth, exercises,routines, set_logs, workouts, admin

@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """
    Manages startup and shutdown events for the FastAPI application.
    Code before 'yield' runs on startup; code after 'yield' runs on shutdown.
    """
    # Startup: nothing extra needed yet (engine connects lazily on first query)
    yield
    # Shutdown: cleanly close all pooled PostgreSQL connections
    await engine.dispose()


app = FastAPI(
    title=settings.APP_NAME,
    version="0.1.0",
    lifespan=lifespan,
)

# CORS Middleware: allows your Angular frontend to call this API from a browser
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,  # Default Angular dev server
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth.router)
app.include_router(exercises.router)
app.include_router(routines.router)  # Add the routines router to the FastAPI app
app.include_router(workouts.router)  # Add the workouts router to the FastAPI app
app.include_router(set_logs.router)  # Add the set_logs router to the FastAPI app
app.include_router(admin.router)

@app.get("/health", tags=["System"])
async def health_check(db: AsyncSession = Depends(get_db)) -> dict[str, str]:
    """
    Verifies that both the FastAPI server and the async PostgreSQL connection are alive.
    """
    try:
        await db.execute(text("SELECT 1"))
        return {"status": "ok", "database": "connected"}
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database connection failed: {exc}",
        )
import os
import sys
import asyncio
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .routers import forecast, wells, zones, location_predictor, stress_map, exports, districts


class LazyForecastModel:
    """Stands in for ForecastModel and loads it (and PyTorch) on first attribute access."""

    def __init__(self, model_dir: str):
        self._model_dir = model_dir
        self._model = None
        self._lock = threading.Lock()

    @property
    def is_loaded(self) -> bool:
        return self._model is not None

    def load(self):
        if self._model is None:
            with self._lock:
                if self._model is None:
                    ml_dir = os.path.abspath(os.path.join(self._model_dir, ".."))
                    if ml_dir not in sys.path:
                        sys.path.insert(0, ml_dir)
                    import gc
                    import torch
                    torch.set_grad_enabled(False)
                    torch.set_num_threads(1)
                    from inference import ForecastModel
                    self._model = ForecastModel(self._model_dir)
                    gc.collect()
                    print(f"[model] Loaded from {self._model_dir}")
        return self._model

    def __getattr__(self, name):
        return getattr(self.load(), name)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Start up without loading the ML model; it loads lazily on first use.
    The /health endpoint reports model_loaded=false until then."""
    print("[startup] Backend starting...")
    
    # MEMORY OPTIMIZATION: Set Python memory limits
    import gc
    gc.set_threshold(400, 5, 5)  # More aggressive garbage collection
    
    # Test database connection
    try:
        from sqlalchemy import text
        from .db import SessionLocal
        db = SessionLocal()
        db.execute(text("SELECT 1"))
        db.close()
        print("[startup] Database connection OK")
    except Exception as e:
        print(f"[startup] WARNING: Database connection failed: {e}")
        print("[startup] Continuing anyway - /health endpoint will still work")

    # PyTorch plus the PGNN-LSTM model need more than Render's free 512 MB, and
    # most requests are served from forecast_cache in the database. So the
    # model loads lazily, on the first request that needs it.
    # Set LOAD_MODEL_AT_STARTUP=1 to load it eagerly on a bigger machine.
    model_dir = os.environ.get("MODEL_ARTIFACT_DIR", "../ml/artifacts")
    model_meta_path = os.path.join(model_dir, "model_metadata.json")
    if os.path.exists(model_meta_path):
        app.state.model = LazyForecastModel(model_dir)
        if os.environ.get("LOAD_MODEL_AT_STARTUP") == "1":
            loop = asyncio.get_event_loop()
            loop.run_in_executor(None, app.state.model.load)
    else:
        app.state.model = None
        print(f"[model] No artifact at {model_meta_path} — forecast endpoint will return 503")

    print("[startup] Backend ready! Model loads on first use.")
    yield
    print("[shutdown] Backend shutting down...")


app = FastAPI(
    title="MP Groundwater Forecast API",
    version="0.1.2",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=False,
)

app.include_router(wells.router)
app.include_router(forecast.router)
app.include_router(zones.router)
app.include_router(location_predictor.router)
app.include_router(stress_map.router)
app.include_router(exports.router)
app.include_router(districts.router)


@app.api_route("/health", methods=["GET", "HEAD"])
def health():
    model = getattr(app.state, "model", None)
    return {
        "status": "ok",
        "model_available": model is not None,
        "model_loaded": bool(model is not None and getattr(model, "is_loaded", True)),
    }

import os
import sys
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
                    import torch
                    torch.set_num_threads(1)
                    from inference import ForecastModel
                    self._model = ForecastModel(self._model_dir)
                    print(f"[model] Loaded model from {self._model_dir}")
        return self._model

    def __getattr__(self, name):
        return getattr(self.load(), name)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load the ML model at startup so it's available for all requests.
    Graph structure (node features + adjacency matrix) is now loaded
    directly by the ForecastModel from pre-built artifacts."""
    print("[startup] Backend starting...")
    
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
    
    # The PGNN-LSTM model needs PyTorch, which alone takes most of the 512 MB on
    # Render's free plan. Most requests are served from forecast_cache in the
    # database, so the model is loaded lazily, on the first request that needs it.
    # Set LOAD_MODEL_AT_STARTUP=1 to load it eagerly on a bigger machine.
    model_dir = os.environ.get("MODEL_ARTIFACT_DIR", "../ml/artifacts")
    model_meta_path = os.path.join(model_dir, "model_metadata.json")
    if os.path.exists(model_meta_path):
        app.state.model = LazyForecastModel(model_dir)
        if os.environ.get("LOAD_MODEL_AT_STARTUP") == "1":
            try:
                app.state.model.load()
            except Exception as e:
                print(f"[startup] WARNING: Model loading failed: {e}")
                app.state.model = None
        else:
            print(f"[startup] Model at {model_dir} will load on first use")
    else:
        app.state.model = None
        print(f"[startup] No model artifact at {model_meta_path} — forecast endpoint will return 503")
    
    print("[startup] Backend ready!")
    yield
    print("[shutdown] Backend shutting down...")


app = FastAPI(
    title="Indore Groundwater Forecast API", 
    version="0.1.1",  # Bumped to force redeploy
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins - fuck browser cache
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=False,  # Must be False with wildcard
)

app.include_router(wells.router)
app.include_router(forecast.router)
app.include_router(zones.router)
app.include_router(location_predictor.router)
app.include_router(stress_map.router)
app.include_router(exports.router)
app.include_router(districts.router)


@app.get("/health")
def health():
    model = getattr(app.state, "model", None)
    return {
        "status": "ok",
        "model_available": model is not None,
        "model_loaded": bool(model is not None and getattr(model, "is_loaded", True)),
    }

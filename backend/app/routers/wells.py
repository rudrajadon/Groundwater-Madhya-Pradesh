from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session
import json
import os

from ..db import get_db
from ..schemas import WellSummary

router = APIRouter(prefix="/api/v1/wells", tags=["wells"])

# Load the pre-generated CMIP6 rainfall forecast once at import time.
# The file is written by etl/generate_rainfall_forecast.py.
_RAINFALL_FORECAST: dict = {}
_RAINFALL_FORECAST_MONTHS: list[str] = []
_RAINFALL_FORECAST_SCENARIO: str = ""

def _load_rainfall_forecast():
    global _RAINFALL_FORECAST, _RAINFALL_FORECAST_MONTHS, _RAINFALL_FORECAST_SCENARIO
    # Look next to this file, then one level up, then in /data
    candidates = [
        os.path.join(os.path.dirname(__file__), "../../../data/rainfall_forecast.json"),
        os.path.join(os.path.dirname(__file__), "../../../../data/rainfall_forecast.json"),
        "/app/data/rainfall_forecast.json",
    ]
    for path in candidates:
        path = os.path.abspath(path)
        if os.path.exists(path):
            with open(path) as f:
                data = json.load(f)
            _RAINFALL_FORECAST = data.get("wells", {})
            _RAINFALL_FORECAST_MONTHS = data.get("months", [])
            _RAINFALL_FORECAST_SCENARIO = data.get("scenario", "SSP5-8.5")
            print(f"[rainfall_forecast] Loaded {len(_RAINFALL_FORECAST)} wells from {path}")
            return
    print("[rainfall_forecast] WARNING: rainfall_forecast.json not found — /rainfall-forecast endpoint will return 404")

_load_rainfall_forecast()


@router.get("", response_model=list[WellSummary])
def list_wells(db: Session = Depends(get_db)):
    """All wells for the map view. trend_label is now cached in the database
    and updated periodically by a background job. See docs/API_CONTRACT.md."""
    rows = db.execute(text("""
        SELECT well_id, district, ST_Y(geom::geometry) AS lat, ST_X(geom::geometry) AS lon,
               block, aquifer_zone, trend_label, geology_type, aquifer_classification
        FROM wells
        WHERE geom IS NOT NULL
    """)).mappings().all()
    return [
        WellSummary(well_id=r["well_id"], lat=r["lat"], lon=r["lon"],
                    block=r["block"], aquifer_zone=r["aquifer_zone"], 
                    trend_label=r["trend_label"],
                    geology_type=r["geology_type"],
                    aquifer_classification=r["aquifer_classification"],
                    district=r["district"])
        for r in rows
    ]


@router.get("/{well_id}/history")
def well_history(well_id: str, db: Session = Depends(get_db)):
    # Verify the well exists
    well_exists = db.execute(
        text("SELECT 1 FROM wells WHERE well_id = :wid"), {"wid": well_id}
    ).fetchone()
    if not well_exists:
        raise HTTPException(status_code=404, detail=f"Well '{well_id}' not found")
    rows = db.execute(text("""
        SELECT date, depth_bgl_m, head_msl_m
        FROM readings WHERE well_id = :wid ORDER BY date
    """), {"wid": well_id}).mappings().all()
    return {"well_id": well_id, "readings": [dict(r) for r in rows]}


@router.get("/{well_id}/rainfall")
def get_well_rainfall(
    well_id: str,
    db: Session = Depends(get_db)
):
    """
    Get monthly rainfall data for a specific well.
    Returns time-series rainfall data that can be plotted alongside water levels.
    """
    query = text("""
        SELECT 
            year,
            month,
            rainfall_mm,
            TO_DATE(year || '-' || month || '-01', 'YYYY-MM-DD') as date
        FROM well_rainfall
        WHERE well_id = :well_id
        ORDER BY year, month
    """)
    
    result = db.execute(query, {"well_id": well_id})
    rows = result.fetchall()
    
    if not rows:
        return {
            "well_id": well_id,
            "rainfall_data": [],
            "message": "No rainfall data available for this well"
        }
    
    rainfall_data = []
    for row in rows:
        rainfall_data.append({
            "year": row[0],
            "month": row[1],
            "rainfall_mm": round(row[2], 2),
            "date": row[3].isoformat() if row[3] else None
        })
    
    # Calculate statistics
    total_rainfall = sum([r["rainfall_mm"] for r in rainfall_data])
    avg_rainfall = total_rainfall / len(rainfall_data) if rainfall_data else 0
    
    return {
        "well_id": well_id,
        "rainfall_data": rainfall_data,
        "total_records": len(rainfall_data),
        "year_range": {
            "min": min([r["year"] for r in rainfall_data]),
            "max": max([r["year"] for r in rainfall_data])
        },
        "statistics": {
            "total_rainfall_mm": round(total_rainfall, 2),
            "avg_monthly_rainfall_mm": round(avg_rainfall, 2)
        }
    }


@router.get("/{well_id}/rainfall-forecast")
def get_well_rainfall_forecast(well_id: str, db: Session = Depends(get_db)):
    """
    Return next-12-months predicted monthly rainfall for a well,
    sourced from CMIP6 SSP5-8.5 NorESM2-LM data.
    Falls back to the nearest well in the forecast file if this well
    is not present (e.g. it was added after the last ETL run).
    """
    if not _RAINFALL_FORECAST:
        raise HTTPException(
            status_code=503,
            detail="Rainfall forecast data not loaded. Run etl/generate_rainfall_forecast.py first.",
        )

    well_data = _RAINFALL_FORECAST.get(well_id)

    if well_data is None:
        # Try nearest-well fallback using DB coordinates
        row = db.execute(
            text("SELECT ST_Y(geom::geometry) AS lat, ST_X(geom::geometry) AS lon FROM wells WHERE well_id = :wid AND geom IS NOT NULL"),
            {"wid": well_id},
        ).mappings().fetchone()
        if not row:
            raise HTTPException(status_code=404, detail=f"Well '{well_id}' not found")

        wlat, wlon = float(row["lat"]), float(row["lon"])
        best_id, best_dist = None, float("inf")
        for fid, fdata in _RAINFALL_FORECAST.items():
            d = (fdata["lat"] - wlat) ** 2 + (fdata["lon"] - wlon) ** 2
            if d < best_dist:
                best_dist, best_id = d, fid
        well_data = _RAINFALL_FORECAST[best_id]
        fallback_note = f"Forecast interpolated from nearest well in dataset ({best_id})."
    else:
        fallback_note = None

    forecast_points = [
        {
            "month": _RAINFALL_FORECAST_MONTHS[i],
            "rainfall_mm": well_data["forecast"][i],
        }
        for i in range(len(_RAINFALL_FORECAST_MONTHS))
    ]

    return {
        "well_id": well_id,
        "scenario": _RAINFALL_FORECAST_SCENARIO,
        "months": _RAINFALL_FORECAST_MONTHS,
        "forecast": forecast_points,
        "note": fallback_note,
    }

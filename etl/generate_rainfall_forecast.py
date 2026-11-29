"""
ETL: Generate next-12-months predicted rainfall for every well.

Source: CMIP6 SSP5-8.5 NorESM2-LM daily precipitation files
        at /Users/rudrajadon/Downloads/CMIP6_MP/SSP585_N/PR/NorESM2-LM/

Output: data/rainfall_forecast.json
  {
    "generated_at": "2026-11-25",
    "scenario": "SSP5-8.5 (NorESM2-LM)",
    "months": ["2026-11", "2026-12", ...],   # 12 entries
    "wells": {
      "<well_id>": {
        "lat": float,
        "lon": float,
        "forecast": [float, ...]   # mm per month, 12 entries
      }
    }
  }

Usage:
    cd groundwater-app
    source .venv/bin/activate
    python etl/generate_rainfall_forecast.py

The script reads well coordinates from the PostgreSQL database using the
DATABASE_URL env var. If that is not set, pass --wells-csv to use a CSV
(columns: well_id, lat, lon).
"""

from __future__ import annotations
import argparse
import datetime
import json
import os
import sys

import numpy as np

CMIP6_DIR = os.path.join(
    os.path.dirname(__file__),
    "../../CMIP6_MP/SSP585_N/PR/NorESM2-LM"
)
OUTPUT_PATH = os.path.join(os.path.dirname(__file__), "../data/rainfall_forecast.json")


def nc_file_for_year(year: int, cmip6_dir: str = CMIP6_DIR) -> str | None:
    import glob
    pattern = os.path.join(cmip6_dir, f"pr_day_NorESM2-LM_ssp585_r1i1p1f1_gn_{year}*.nc")
    files = glob.glob(pattern)
    return files[0] if files else None


def monthly_rainfall_mm(nc_path: str, lat_i: int, lon_i: int, year: int) -> dict[int, float]:
    """Return {month: total_mm} for the requested grid cell from one yearly file."""
    import netCDF4 as nc4
    from netCDF4 import num2date

    ds = nc4.Dataset(nc_path)
    times = ds.variables["time"]
    dates = num2date(times[:], times.units,
                     getattr(times, "calendar", "standard"))
    months_arr = np.array([d.month for d in dates])
    pr_var = ds.variables["pr"]  # kg m-2 s-1

    result: dict[int, float] = {}
    for m in range(1, 13):
        mask = months_arr == m
        if not mask.any():
            continue
        daily = np.ma.filled(pr_var[mask, lat_i, lon_i], np.nan)
        # kg m-2 s-1 × 86400 s/day = mm/day; sum over days = mm/month
        result[m] = float(np.nansum(daily) * 86400)
    ds.close()
    return result


def nearest_grid_indices(lat: float, lon: float,
                         grid_lats: np.ndarray, grid_lons: np.ndarray,
                         valid_mask: np.ndarray | None = None) -> tuple[int, int]:
    """
    Return (lat_i, lon_i) of the nearest grid point.
    If valid_mask is supplied (True where the cell has real data), search
    within valid cells only — avoids landing on masked/ocean points.
    """
    if valid_mask is not None:
        valid_lats, valid_lons = np.where(valid_mask)
        if len(valid_lats) == 0:
            # Fallback: ignore mask
            pass
        else:
            dists = (grid_lats[valid_lats] - lat) ** 2 + (grid_lons[valid_lons] - lon) ** 2
            best = int(np.argmin(dists))
            return int(valid_lats[best]), int(valid_lons[best])

    lat_i = int(np.argmin(np.abs(grid_lats - lat)))
    lon_i = int(np.argmin(np.abs(grid_lons - lon)))
    return lat_i, lon_i


def get_wells_from_db() -> list[dict]:
    """Fetch well_id, lat, lon from the production database."""
    import sqlalchemy
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        raise RuntimeError("DATABASE_URL env var not set")
    engine = sqlalchemy.create_engine(db_url, pool_pre_ping=True)
    with engine.connect() as conn:
        rows = conn.execute(sqlalchemy.text("""
            SELECT well_id,
                   ST_Y(geom::geometry) AS lat,
                   ST_X(geom::geometry) AS lon
            FROM wells
            WHERE geom IS NOT NULL
        """)).mappings().all()
    return [{"well_id": r["well_id"], "lat": float(r["lat"]), "lon": float(r["lon"])}
            for r in rows]


def get_wells_from_csv(path: str) -> list[dict]:
    import csv
    with open(path) as f:
        reader = csv.DictReader(f)
        return [{"well_id": r["well_id"], "lat": float(r["lat"]), "lon": float(r["lon"])}
                for r in reader]


def build_target_months() -> list[tuple[int, int]]:
    """Return the next 12 (year, month) pairs starting from today."""
    today = datetime.date.today()
    result = []
    y, m = today.year, today.month
    for _ in range(12):
        result.append((y, m))
        m += 1
        if m > 12:
            m = 1
            y += 1
    return result


def main():
    parser = argparse.ArgumentParser(description="Generate CMIP6 rainfall forecast JSON")
    parser.add_argument("--wells-csv", help="CSV with well_id,lat,lon columns (skips DB)")
    parser.add_argument("--cmip6-dir", default=None, help="Path to CMIP6 NC files")
    parser.add_argument("--output", default=OUTPUT_PATH, help="Output JSON path")
    args = parser.parse_args()

    cmip6_dir = args.cmip6_dir or CMIP6_DIR

    print("Loading wells...")
    if args.wells_csv:
        wells = get_wells_from_csv(args.wells_csv)
    else:
        wells = get_wells_from_db()
    print(f"  {len(wells)} wells loaded")

    target_months = build_target_months()
    print(f"Target months: {target_months}")

    # Load grid coordinates from any available file
    needed_years = sorted(set(y for y, _ in target_months))
    first_file = nc_file_for_year(needed_years[0], cmip6_dir)
    if not first_file:
        sys.exit(f"ERROR: No CMIP6 file found for year {needed_years[0]} in {cmip6_dir}")

    import netCDF4 as nc4
    ds0 = nc4.Dataset(first_file)
    grid_lats = ds0.variables["lat"][:]
    grid_lons = ds0.variables["lon"][:]
    ds0.close()

    print(f"Grid: {len(grid_lats)} lats × {len(grid_lons)} lons")

    # Pre-load all needed year→{month→{lat_i×lon_i→mm}} data
    # Strategy: load one year at a time, build a cache of (year, month) → 2-D array (lat, lon)
    year_month_grid: dict[tuple[int, int], np.ndarray] = {}
    valid_mask: np.ndarray | None = None  # built from first non-trivial grid

    for year in needed_years:
        nc_path = nc_file_for_year(year, cmip6_dir)
        if not nc_path:
            print(f"  WARNING: No file for year {year}, rainfall will be 0 for those months")
            for _, m in [(y, m) for y, m in target_months if y == year]:
                year_month_grid[(year, m)] = np.zeros((len(grid_lats), len(grid_lons)))
            continue

        print(f"  Loading {os.path.basename(nc_path)} ...")
        from netCDF4 import num2date
        ds = nc4.Dataset(nc_path)
        times = ds.variables["time"]
        dates = num2date(times[:], times.units, getattr(times, "calendar", "standard"))
        months_arr = np.array([d.month for d in dates])
        pr_var = ds.variables["pr"]  # (time, lat, lon)

        months_needed = [m for y, m in target_months if y == year]
        for m in months_needed:
            mask = months_arr == m
            if not mask.any():
                year_month_grid[(year, m)] = np.zeros((len(grid_lats), len(grid_lons)))
                continue
            daily = np.ma.filled(pr_var[mask, :, :], 0.0)  # (days, lat, lon)
            grid = np.sum(daily, axis=0) * 86400  # mm/month grid
            year_month_grid[(year, m)] = grid
            # Build valid_mask: cells that have real (non-masked) data in monsoon months
            if valid_mask is None and m in (6, 7, 8):
                raw = pr_var[mask, :, :]  # masked array
                # A cell is valid if it has at least one unmasked day
                any_valid = ~np.all(np.ma.getmaskarray(raw), axis=0)
                if any_valid.any():
                    valid_mask = any_valid
        ds.close()

    # For each well, find its grid cell and extract monthly values
    print("Computing per-well forecasts...")
    wells_out: dict[str, dict] = {}
    for w in wells:
        lat_i, lon_i = nearest_grid_indices(w["lat"], w["lon"], grid_lats, grid_lons, valid_mask)
        forecast_mm = []
        for y, m in target_months:
            grid = year_month_grid.get((y, m))
            mm = float(grid[lat_i, lon_i]) if grid is not None else 0.0
            forecast_mm.append(round(mm, 1))
        wells_out[w["well_id"]] = {
            "lat": w["lat"],
            "lon": w["lon"],
            "forecast": forecast_mm,
        }

    month_labels = [f"{y}-{m:02d}" for y, m in target_months]
    output = {
        "generated_at": datetime.date.today().isoformat(),
        "scenario": "SSP5-8.5 (NorESM2-LM)",
        "months": month_labels,
        "wells": wells_out,
    }

    os.makedirs(os.path.dirname(args.output), exist_ok=True)
    with open(args.output, "w") as f:
        json.dump(output, f, separators=(",", ":"))

    print(f"Written: {args.output}  ({len(wells_out)} wells, {len(month_labels)} months)")


if __name__ == "__main__":
    main()

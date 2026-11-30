import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";
import { ForecastResponse, RainfallForecastResponse } from "../lib/api";
import ForecastChart from "./ForecastChart";
import RainfallChart from "./RainfallChart";
import RainfallForecastChart from "./RainfallForecastChart";

interface WellDetailProps {
  pointForecast: ForecastResponse;
  history: any[];
  rainfall: any[];
  rainfallForecast: RainfallForecastResponse | null;
  darkMode: boolean;
  compact?: boolean;
  district?: string | null;
  onExport: () => void;
}

const TREND_TONE: Record<string, string> = {
  Critical: "critical",
  Watch: "watch",
  Stable: "stable",
};

function displayId(id: string) {
  if (!id.startsWith("POINT_")) return id;
  const [latS, lonS] = id.replace("POINT_", "").split("_");
  const lat = parseFloat(latS);
  const lon = parseFloat(lonS);
  return `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? "N" : "S"}, ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? "E" : "W"}`;
}

function titleCase(s?: string | null) {
  if (!s) return "";
  return s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Well summary, status and charts. Shared by the desktop sidebar and the mobile drawer. */
export default function WellDetail({
  pointForecast,
  history,
  rainfall,
  rainfallForecast,
  darkMode,
  compact = false,
  district,
  onExport,
}: WellDetailProps) {
  const tone = TREND_TONE[pointForecast.trend_label] || "unknown";
  const isPoint = pointForecast.well_id.startsWith("POINT_");
  const place = titleCase(district || pointForecast.district);

  const historyChartData = history
    .filter((r: any) => r.head_msl_m != null)
    .map((r: any) => ({ date: r.date, head: r.head_msl_m }));
  const heads = historyChartData.map((d) => d.head as number);
  const hMin = heads.length ? Math.min(...heads) : 0;
  const hMax = heads.length ? Math.max(...heads) : 0;
  const hPad = Math.max((hMax - hMin) * 0.2, 1);

  const latest = heads.length ? heads[heads.length - 1] : null;
  const fc = pointForecast.forecast || [];
  const fcEnd = fc.length ? fc[fc.length - 1].head_msl_m : null;
  const fcStart = latest ?? (fc.length ? fc[0].head_msl_m : null);
  const outlook = fcEnd != null && fcStart != null ? fcEnd - fcStart : null;

  let span = "";
  if (history.length) {
    const times = history.map((r: any) => new Date(r.date).getTime());
    const years = Math.floor((Math.max(...times) - Math.min(...times)) / (365.25 * 864e5));
    span = years >= 1 ? `${years} yr` : `${history.length}`;
  }

  const axisColor = darkMode ? "#5f6f53" : "#c8d4b8";
  const tickFill = darkMode ? "#93a285" : "#5f6f53";

  return (
    <div className={`wd ${darkMode ? "dark" : ""} ${compact ? "compact" : ""}`}>
      {/* Summary */}
      <section className="wd-hero">
        <div className="wd-hero-top">
          <span className="wd-eyebrow">
            {isPoint ? "Custom location" : "Observation well"}
            {place && <> · {place}</>}
          </span>
          <span className={`wd-pill ${tone}`}>
            <span className="wd-pill-dot" />
            {pointForecast.trend_label}
          </span>
        </div>
        <h3 className="wd-id">{displayId(pointForecast.well_id)}</h3>
        {pointForecast.geology_type && pointForecast.geology_type !== "Unknown" && (
          <div className="wd-tags">
            <span className="wd-tag">{pointForecast.geology_type} geology</span>
          </div>
        )}

        <dl className="wd-stats">
          <div>
            <dt>Latest level</dt>
            <dd>{latest != null ? latest.toFixed(1) : "–"}<small> m MSL</small></dd>
          </div>
          <div>
            <dt>12-mo outlook</dt>
            <dd className={outlook != null && outlook < 0 ? "down" : "up"}>
              {outlook != null ? `${outlook >= 0 ? "+" : "−"}${Math.abs(outlook).toFixed(2)}` : "–"}
              <small> m</small>
            </dd>
          </div>
          <div>
            <dt>Record</dt>
            <dd>{span || "–"}<small>{span.endsWith("yr") ? "" : " pts"}</small></dd>
          </div>
        </dl>

        <button type="button" className="wd-export" onClick={onExport}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
          Export report
        </button>
      </section>

      {/* Status */}
      <section className={`wd-status ${tone}`}>
        <div className="wd-card-label">Assessment</div>
        <p>{pointForecast.recommendation}</p>
      </section>

      {/* Historical levels */}
      {historyChartData.length > 0 && (
        <section className="wd-card">
          <header className="wd-card-head">
            <h4>Historical water level</h4>
            <span className="wd-meta">{historyChartData.length} readings</span>
          </header>
          <ResponsiveContainer width="100%" height={compact ? 190 : 240}>
            <LineChart data={historyChartData} margin={{ top: 6, right: 6, bottom: 0, left: -6 }}>
              <defs>
                <linearGradient id="wdHist" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor={darkMode ? "#7fb83a" : "#6aa531"} />
                  <stop offset="100%" stopColor={darkMode ? "#b6f24c" : "#3b7d10"} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="2 4" stroke={darkMode ? "#2e3c25" : "#e6eddb"} vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 10, fill: tickFill }}
                stroke={axisColor}
                tickLine={false}
                minTickGap={28}
                tickFormatter={(v) => String(new Date(v).getFullYear())}
              />
              <YAxis
                width={48}
                tick={{ fontSize: 10, fill: tickFill }}
                stroke={axisColor}
                tickLine={false}
                axisLine={false}
                domain={[Math.floor((hMin - hPad) * 10) / 10, Math.ceil((hMax + hPad) * 10) / 10]}
                tickFormatter={(v) => Number(v).toFixed(0)}
              />
              <Tooltip
                contentStyle={{
                  background: darkMode ? "#1b2715" : "#fff",
                  border: `1px solid ${darkMode ? "#2e3c25" : "#dde6cf"}`,
                  borderRadius: 10,
                  fontSize: 12,
                  color: darkMode ? "#f7fbef" : "#121b0e",
                }}
                labelFormatter={(v) => new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                formatter={(v: any) => [`${Number(v).toFixed(2)} m`, "Head (MSL)"]}
              />
              <Line type="monotone" dataKey="head" stroke="url(#wdHist)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </section>
      )}

      {/* Forecast */}
      {fc.length > 0 && (
        <section className="wd-card">
          <header className="wd-card-head">
            <h4>12-month forecast</h4>
            <span className="wd-meta">PGNN + LSTM · 95% CI</span>
          </header>
          <ForecastChart forecast={fc} darkMode={darkMode} compact={compact} />
        </section>
      )}

      {/* Rainfall history */}
      {rainfall.length > 0 && (
        <section className="wd-card">
          {compact && (
            <header className="wd-card-head">
              <h4>Rainfall history</h4>
            </header>
          )}
          <RainfallChart rainfall={rainfall} darkMode={darkMode} compact={compact} />
        </section>
      )}

      {/* CMIP6 rainfall outlook */}
      {rainfallForecast && rainfallForecast.forecast.length > 0 && (
        <section className="wd-card">
          <RainfallForecastChart
            forecast={rainfallForecast.forecast}
            scenario={rainfallForecast.scenario}
            darkMode={darkMode}
            note={rainfallForecast.note}
          />
        </section>
      )}
    </div>
  );
}

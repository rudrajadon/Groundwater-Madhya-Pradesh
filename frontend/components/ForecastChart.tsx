import { ComposedChart, Area, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";
import { ForecastPoint } from "../lib/api";

export default function ForecastChart({ 
  forecast, 
  data, 
  darkMode = false, 
  compact = false 
}: { 
  forecast?: ForecastPoint[];
  data?: ForecastPoint[];
  darkMode?: boolean;
  compact?: boolean;
}) {
  const forecastData = forecast || data;
  if (!forecastData) return null;
  const chartData = forecastData.map((p) => ({
    month: `M+${p.month_index}`,
    head: p.head_msl_m,
    lower: p.lower_m,
    upper: p.upper_m,
  }));

  // Calculate Y-axis domain to show variation clearly
  const allValues = forecastData.flatMap(p => [p.head_msl_m, p.lower_m, p.upper_m]);
  const minValue = Math.min(...allValues);
  const maxValue = Math.max(...allValues);
  const actualRange = maxValue - minValue;
  
  // Add 20% padding to zoom in tight on the data
  const padding = Math.max(actualRange * 0.2, 1);
  const yMin = Math.floor((minValue - padding) * 10) / 10;
  const yMax = Math.ceil((maxValue + padding) * 10) / 10;

  const tickFill = darkMode ? "#93a285" : "#5f6f53";
  const axisColor = darkMode ? "#5f6f53" : "#c8d4b8";
  const line = darkMode ? "#b6f24c" : "#3b7d10";
  const band = darkMode ? "#7fa35a" : "#a9d672";

  return (
    <div>
      <ResponsiveContainer width="100%" height={compact ? 200 : 250}>
        <ComposedChart data={chartData.map((d) => ({ ...d, range: [d.lower, d.upper] }))} margin={{ top: 6, right: 6, bottom: 0, left: -6 }}>
          <defs>
            <linearGradient id="fcBand" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={band} stopOpacity={0.45} />
              <stop offset="100%" stopColor={band} stopOpacity={0.18} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="2 4" stroke={darkMode ? "#2e3c25" : "#e6eddb"} vertical={false} />
          <XAxis dataKey="month" tickLine={false} tick={{ fontSize: 10, fill: tickFill }} stroke={axisColor} interval={compact ? 1 : 0} />
          <YAxis
            width={48}
            domain={[yMin, yMax]}
            type="number"
            axisLine={false}
            tickLine={false}
            tickFormatter={(value) => value.toFixed(1)}
            tick={{ fontSize: 10, fill: tickFill }}
          />
          <Tooltip
            formatter={(value: any, name: string) =>
              Array.isArray(value)
                ? [`${value[0].toFixed(2)} – ${value[1].toFixed(2)} m`, "95% interval"]
                : [`${Number(value).toFixed(2)} m MSL`, name]
            }
            contentStyle={{
              background: darkMode ? "#1b2715" : "#fff",
              border: `1px solid ${darkMode ? "#2e3c25" : "#dde6cf"}`,
              borderRadius: 10,
              fontSize: 12,
              color: darkMode ? "#f7fbef" : "#121b0e",
            }}
          />
          <Area type="monotone" dataKey="range" stroke="none" fill="url(#fcBand)" name="95% interval" isAnimationActive={false} />
          <Line type="monotone" dataKey="head" name="Forecast" stroke={line} strokeWidth={2.4} dot={false} activeDot={{ r: 4 }} />
        </ComposedChart>
      </ResponsiveContainer>
      <div className="chart-key">
        <span><i className="key-line" style={{ background: line }} />Forecast head</span>
        <span><i className="key-band" style={{ background: band }} />95% confidence band</span>
      </div>
    </div>
  );
}

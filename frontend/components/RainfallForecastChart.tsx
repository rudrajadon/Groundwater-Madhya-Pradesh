import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
} from "recharts";
import { RainfallForecastPoint } from "../lib/api";

interface Props {
  forecast: RainfallForecastPoint[];
  scenario: string;
  darkMode?: boolean;
  note?: string | null;
}

const MONTH_SHORT: Record<string, string> = {
  "01": "Jan", "02": "Feb", "03": "Mar", "04": "Apr",
  "05": "May", "06": "Jun", "07": "Jul", "08": "Aug",
  "09": "Sep", "10": "Oct", "11": "Nov", "12": "Dec",
};

function formatMonth(ym: string): string {
  // ym is "2026-11"
  const [year, month] = ym.split("-");
  return `${MONTH_SHORT[month] ?? month} '${year.slice(2)}`;
}

function barColor(mm: number, dark: boolean): string {
  if (mm >= 300) return dark ? "#1d4ed8" : "#1e40af";  // deep blue - heavy
  if (mm >= 100) return dark ? "#3b82f6" : "#2563eb";  // blue - moderate
  if (mm >= 20)  return dark ? "#93c5fd" : "#60a5fa";  // light blue - light
  return dark ? "#46563b" : "#c8d4b8";                  // gray - dry
}

export default function RainfallForecastChart({ forecast, scenario, darkMode = false, note }: Props) {
  if (!forecast || forecast.length === 0) return null;

  const data = forecast.map((p) => ({
    label: formatMonth(p.month),
    mm: p.rainfall_mm,
  }));

  const maxMm = Math.max(...data.map((d) => d.mm));
  const totalMm = data.reduce((s, d) => s + d.mm, 0);

  const textColor   = darkMode ? "#c8d4b8" : "#2e3c25";
  const gridColor   = darkMode ? "#2e3c25" : "#dde6cf";
  const bgColor     = darkMode ? "#1b2715" : "#ffffff";
  const borderColor = darkMode ? "#2e3c25" : "#dde6cf";

  return (
    <div>
      {/* Header */}
      <header className="wd-card-head">
        <div>
          <h4>Predicted rainfall · next 12 months</h4>
          <span className="wd-sub">CMIP6 {scenario}</span>
        </div>
        <span className="wd-figure">{Math.round(totalMm)}<small> mm total</small></span>
      </header>

      {/* Chart */}
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={data} margin={{ top: 4, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="2 4" stroke={gridColor} vertical={false} />
          <XAxis
            dataKey="label"
            stroke={darkMode ? "#5f6f53" : "#c8d4b8"}
            tickLine={false}
            tick={{ fill: darkMode ? "#93a285" : "#5f6f53", fontSize: 10 }}
            tickFormatter={(v: string) => v.split(" ")[0].slice(0, 1)}
            minTickGap={4}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: darkMode ? "#93a285" : "#5f6f53", fontSize: 10 }}
            width={40}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: bgColor,
              border: `1px solid ${borderColor}`,
              borderRadius: 10,
              color: darkMode ? "#f7fbef" : "#121b0e",
              fontSize: 12,
            }}
            formatter={(value: number) => [`${value.toFixed(1)} mm`, "Rainfall"]}
          />
          <Bar dataKey="mm" name="Rainfall (mm)" radius={[4, 4, 0, 0]} maxBarSize={22}>
            {data.map((entry, i) => (
              <Cell key={i} fill={barColor(entry.mm, darkMode)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      {/* Legend */}
      <div className="chart-key">
        {[
          { color: darkMode ? "#1d4ed8" : "#1e40af", label: "≥ 300 mm (heavy)" },
          { color: darkMode ? "#3b82f6" : "#2563eb", label: "100–300 mm (moderate)" },
          { color: darkMode ? "#93c5fd" : "#60a5fa", label: "20–100 mm (light)" },
          { color: darkMode ? "#46563b" : "#c8d4b8", label: "< 20 mm (dry)" },
        ].map((item) => (
          <span key={item.label}>
            <i className="key-band" style={{ background: item.color }} />
            {item.label}
          </span>
        ))}
      </div>

      {/* Fallback note if interpolated */}
      {note && (
        <div style={{
          marginTop: 10, fontSize: 12, color: "var(--warning)",
          background: "rgba(245, 158, 11, 0.08)",
          border: "1px solid rgba(245, 158, 11, 0.2)",
          borderRadius: 6, padding: "8px 12px",
        }}>
          {note}
        </div>
      )}
    </div>
  );
}

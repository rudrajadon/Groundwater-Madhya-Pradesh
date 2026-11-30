import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, ReferenceLine } from 'recharts';

interface RainfallData {
  year: number;
  month: number;
  rainfall_mm: number;
  date: string;
}

interface RainfallChartProps {
  rainfall?: RainfallData[];
  data?: RainfallData[];
  darkMode?: boolean;
  compact?: boolean;
}

/** Annual rainfall for the last ten complete-ish years, with the period average marked. */
export default function RainfallChart({ rainfall, data, darkMode = false, compact = false }: RainfallChartProps) {
  const rainfallData = rainfall || data;
  if (!rainfallData || rainfallData.length === 0) {
    return <p className="chart-empty">No rainfall data available for this well.</p>;
  }

  const lastYear = Math.max(...rainfallData.map((d) => d.year));
  const recentData = rainfallData.filter((d) => d.year > lastYear - 10);

  const annualData: { [key: number]: number } = {};
  recentData.forEach((d) => {
    annualData[d.year] = (annualData[d.year] || 0) + d.rainfall_mm;
  });

  const chartData = Object.entries(annualData).map(([year, total]) => ({
    label: year,
    rainfall: Math.round(total),
  }));

  const avgRainfall = chartData.reduce((sum, d) => sum + d.rainfall, 0) / chartData.length;

  const tickFill = darkMode ? '#93a285' : '#5f6f53';
  const axisColor = darkMode ? '#5f6f53' : '#c8d4b8';
  const gridColor = darkMode ? '#2e3c25' : '#e6eddb';
  const barColor = darkMode ? '#6aa5d8' : '#4f8fc0';

  return (
    <div>
      <header className="wd-card-head">
        <h4>Annual rainfall</h4>
        <span className="wd-meta">avg {Math.round(avgRainfall)} mm/yr</span>
      </header>
      <ResponsiveContainer width="100%" height={compact ? 190 : 230}>
        <BarChart data={chartData} margin={{ top: 6, right: 6, left: -6, bottom: 0 }}>
          <CartesianGrid strokeDasharray="2 4" stroke={gridColor} vertical={false} />
          <XAxis
            dataKey="label"
            stroke={axisColor}
            tickLine={false}
            tick={{ fill: tickFill, fontSize: 10 }}
            tickFormatter={(v: string) => `'${v.slice(2)}`}
          />
          <YAxis width={48} stroke={axisColor} axisLine={false} tickLine={false} tick={{ fill: tickFill, fontSize: 10 }} />
          <Tooltip
            cursor={{ fill: darkMode ? 'rgba(182,242,76,0.06)' : 'rgba(59,125,16,0.06)' }}
            contentStyle={{
              backgroundColor: darkMode ? '#1b2715' : '#ffffff',
              border: `1px solid ${darkMode ? '#2e3c25' : '#dde6cf'}`,
              borderRadius: 10,
              color: darkMode ? '#f7fbef' : '#121b0e',
              fontSize: 12,
            }}
            formatter={(value: number) => [`${value} mm`, 'Rainfall']}
          />
          <ReferenceLine y={avgRainfall} stroke={darkMode ? '#b6f24c' : '#3b7d10'} strokeDasharray="4 4" strokeWidth={1.2} />
          <Bar dataKey="rainfall" fill={barColor} radius={[5, 5, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

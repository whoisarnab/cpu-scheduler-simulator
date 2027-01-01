import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  algorithms,
  type SchedulingResult,
} from "../types/scheduling";
import {
  algorithmColors,
  comparisonMetrics,
  formatMetric,
  getAlgorithmName,
  type ComparisonMetric,
} from "../services/comparison";

interface PerformanceChartProps {
  results: readonly SchedulingResult[];
  metric: ComparisonMetric;
}

export function PerformanceChart({ results, metric }: PerformanceChartProps) {
  const definition = comparisonMetrics.find((item) => item.id === metric);
  if (!definition) {
    return null;
  }

  const data = results
    .filter((result) => Number.isFinite(result[metric]))
    .map((result) => ({
      algorithm: result.algorithm,
      name:
        algorithms.find((algorithm) => algorithm.id === result.algorithm)
          ?.shortName ?? getAlgorithmName(result.algorithm),
      fullName: getAlgorithmName(result.algorithm),
      value: result[metric],
    }));

  return (
    <div
      className="performance-chart"
      role="img"
      aria-label={`${definition.label} by algorithm, in ${definition.unit}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 12, right: 8, bottom: 18, left: 24 }}>
          <CartesianGrid
            vertical={false}
            stroke="var(--chart-grid)"
            strokeDasharray="3 5"
          />
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            height={40}
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            label={{
              value: "Algorithm",
              position: "insideBottom",
              offset: -8,
              fill: "var(--muted)",
              fontSize: 9,
            }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={42}
            domain={[0, "auto"]}
            tickFormatter={(value: number) => value.toFixed(2)}
            tick={{ fill: "var(--muted)", fontSize: 9 }}
            label={{
              value: `${definition.label} (${definition.unit})`,
              angle: -90,
              position: "insideLeft",
              fill: "var(--muted)",
              fontSize: 9,
              textAnchor: "middle",
            }}
          />
          <Tooltip<number, string>
            cursor={{ fill: "var(--surface-hover)" }}
            labelFormatter={(label, payload) =>
              payload?.[0]?.payload?.fullName ?? label
            }
            contentStyle={{
              borderRadius: 10,
              border: "1px solid var(--border)",
              background: "var(--surface)",
            }}
            labelStyle={{ color: "var(--text)", fontWeight: 700 }}
            formatter={(value) => [
              formatMetric(Number(value), metric),
              definition.label,
            ]}
          />
          <Bar
            dataKey="value"
            name={definition.label}
            radius={[5, 5, 0, 0]}
            maxBarSize={42}
          >
            {data.map((item) => (
              <Cell
                key={item.algorithm}
                fill={algorithmColors[item.algorithm]}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

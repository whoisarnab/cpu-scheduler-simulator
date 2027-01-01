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

interface AlgorithmTickProps {
  x?: number;
  y?: number;
  payload?: { value?: string };
}

function AlgorithmTick({ x = 0, y = 0, payload }: AlgorithmTickProps) {
  const label = payload?.value ?? "";
  const lines =
    label === "Priority"
      ? ["Prio"]
      : label === "Priority · P"
        ? ["Prio", "Preempt."]
        : [label];
  const fullName = algorithms.find(
    (algorithm) => algorithm.shortName === label,
  )?.name;

  return (
    <g transform={`translate(${x},${y})`}>
      <text
        textAnchor="middle"
        fill="var(--muted-dark)"
        fontSize={11}
        y={lines.length > 1 ? -2 : 4}
      >
        <title>{fullName ?? label}</title>
        {lines.map((line, index) => (
          <tspan
            key={line}
            x={0}
            dy={index === 0 ? 0 : 12}
          >
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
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
      <span className="chart-unit-label" aria-hidden="true">
        Unit: {definition.unit}
      </span>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 26, right: 14, bottom: 8, left: 8 }}
          barCategoryGap="20%"
        >
          <CartesianGrid
            vertical={false}
            stroke="var(--chart-grid)"
            strokeDasharray="3 5"
          />
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            height={48}
            interval={0}
            tick={<AlgorithmTick />}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={52}
            domain={[0, "auto"]}
            tickFormatter={(value: number) => Number(value).toFixed(1)}
            tick={{ fill: "var(--muted-dark)", fontSize: 11 }}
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
              fontSize: 13,
              lineHeight: 1.4,
            }}
            labelStyle={{ color: "var(--text)", fontSize: 13, fontWeight: 700 }}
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

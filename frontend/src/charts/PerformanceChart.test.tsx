import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PerformanceChart } from "./PerformanceChart";
import { schedulingResultFixture } from "../test/schedulingFixture";
import {
  chartMetrics,
  comparisonMetrics,
} from "../services/comparison";

describe("performance comparison charts", () => {
  it.each(chartMetrics)(
    "provides an accessible description for %s",
    (metric) => {
      const definition = comparisonMetrics.find((item) => item.id === metric);
      if (!definition) {
        throw new Error(`Missing metric definition for ${metric}.`);
      }

      render(
        <PerformanceChart
          results={[schedulingResultFixture]}
          metric={metric}
        />,
      );

      expect(
        screen.getByRole("img", {
          name: `${definition.label} by algorithm, in ${definition.unit}`,
        }),
      ).toBeInTheDocument();
      expect(screen.getByText(`Unit: ${definition.unit}`)).toBeVisible();
    },
  );
});

export const chartPalette = [
  "var(--chart-blue)",
  "var(--chart-purple)",
  "var(--chart-mint)",
  "var(--chart-orange)",
  "var(--chart-pink)",
  "var(--chart-teal)",
] as const;

export function processColorForIndex(index: number): string {
  return (
    chartPalette[index] ??
    `hsl(${(index * 137.508 + 214) % 360} 63% 53%)`
  );
}

export function processColorForId(processId: string): string {
  let hash = 0;
  for (let index = 0; index < processId.length; index += 1) {
    hash = (hash * 31 + processId.charCodeAt(index)) >>> 0;
  }
  return `hsl(${(hash * 137.508) % 360} 63% 53%)`;
}

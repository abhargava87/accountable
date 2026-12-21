// The chart colors, read from the tokens on <html> (spec 3.5). Recharts draws in SVG, and SVG attributes can't read
// CSS variables, so the values are read here and handed to the chart as plain colors.
import { useTheme } from './theme';

export interface ChartColors {
  sea: string;
  cerulean: string;
  ink: string;
  white: string;
  grid: string;
  cursor: string;
  axisText: string;
}

const TOKEN_FOR: Record<keyof ChartColors, string> = {
  sea: '--color-sea',
  cerulean: '--color-cerulean',
  ink: '--color-ink',
  white: '--color-white',
  grid: '--color-grid',
  cursor: '--color-cursor',
  axisText: '--color-muted',
};

export function readChartColors(): ChartColors {
  const style = getComputedStyle(document.documentElement);
  const entries = Object.entries(TOKEN_FOR).map(([key, token]) => [key, style.getPropertyValue(token).trim()]);
  return Object.fromEntries(entries) as ChartColors;
}

// Subscribing to the mode re-renders a chart when it changes, and the colors are read again on that render.
export function useChartColors(): ChartColors {
  useTheme();
  return readChartColors();
}

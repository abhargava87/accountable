import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { cloneElement, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DASHBOARD } from '../../test/fixtures';
import { themeStore } from '../../theme/theme';
import { DealsChart, RevenueChart } from './charts';

// jsdom has no layout, so Recharts would draw nothing at all. This gives each chart a fixed size, so its labels and
// tooltips render. The tests read the text only, never the drawing.
vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({
      children,
      height,
    }: {
      children: ReactElement<{ width?: number; height?: number }>;
      height: number;
    }) => cloneElement(children, { width: 720, height }),
  };
});

const MONTHS = DASHBOARD.monthly;

// Moves the pointer over the chart at a horizontal position. Recharts shows the nearest month to it.
function pointAt(container: HTMLElement, x: number) {
  const plot = container.querySelector('.recharts-wrapper');
  if (!plot) throw new Error('The chart did not draw');
  fireEvent.mouseMove(plot, { clientX: x, pageX: x, clientY: 100, pageY: 100 });
}

describe('revenue chart', () => {
  it('labels each of the twelve months along the bottom, in order', () => {
    const { container } = render(<RevenueChart months={MONTHS} />);
    const months = within(container).getAllByText(/^[A-Z][a-z]{2}$/);
    expect(months.map((month) => month.textContent)).toEqual([
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ]);
  });

  it('shows the money scale in short form, such as $100k', () => {
    render(<RevenueChart months={MONTHS} />);
    expect(screen.getByText('$100k')).toBeInTheDocument();
    expect(screen.getByText('$25k')).toBeInTheDocument();
  });

  it('shows the revenue won and the month under the pointer', async () => {
    const { container } = render(<RevenueChart months={MONTHS} />);
    pointAt(container, 197);
    expect(await screen.findByText('$66,000')).toBeInTheDocument();
    expect(screen.getByText('Mar', { selector: '.chart-tooltip-label' })).toBeInTheDocument();
  });

  it('shows $0 for a month with no wins', async () => {
    const { container } = render(<RevenueChart months={MONTHS} />);
    pointAt(container, 130);
    expect(await screen.findByText('$0', { selector: '.chart-tooltip-value' })).toBeInTheDocument();
    expect(screen.getByText('Feb', { selector: '.chart-tooltip-label' })).toBeInTheDocument();
  });
});

describe('deals chart', () => {
  it('labels the months along the bottom, the same as the revenue chart', () => {
    const { container } = render(<DealsChart months={MONTHS} />);
    const months = within(container).getAllByText(/^[A-Z][a-z]{2}$/);
    expect(months).toHaveLength(12);
    expect(months[0]).toHaveTextContent('Jan');
    expect(months[11]).toHaveTextContent('Dec');
  });

  it('writes the count above each month with wins, and nothing above a month without', () => {
    const { container } = render(<DealsChart months={MONTHS} />);
    const counts = Array.from(container.querySelectorAll('.recharts-label')).map((label) => label.textContent);
    expect(counts).toEqual(['1', '2', '1', '1', '1', '2', '1', '1', '1', '1']);
  });

  it('shows the deals won and the month under the pointer, in the plural for two or more', async () => {
    const { container } = render(<DealsChart months={MONTHS} />);
    pointAt(container, 174);
    expect(await screen.findByText('2 deals won')).toBeInTheDocument();
    expect(screen.getByText('Mar', { selector: '.chart-tooltip-label' })).toBeInTheDocument();
  });

  it('says deal in the singular for one win', async () => {
    const { container } = render(<DealsChart months={MONTHS} />);
    pointAt(container, 60);
    expect(await screen.findByText('1 deal won')).toBeInTheDocument();
    expect(screen.getByText('Jan', { selector: '.chart-tooltip-label' })).toBeInTheDocument();
  });
});

// The charts read their colours from the tokens, so the real token sheet is loaded for these tests.
describe('chart colours follow the mode', () => {
  const tokensCss = readFileSync(path.join(__dirname, '../../theme/tokens.css'), 'utf8');

  beforeEach(() => {
    const style = document.createElement('style');
    style.textContent = tokensCss;
    document.head.append(style);
    themeStore.setTheme('light');
  });

  afterEach(() => {
    document.head.querySelectorAll('style').forEach((style) => style.remove());
    themeStore.setTheme('light');
  });

  function switchTo(mode: 'light' | 'dark') {
    act(() => themeStore.setTheme(mode));
  }

  it('draws the revenue line and its gridlines in the light colours, then in the dark ones', () => {
    const { container } = render(<RevenueChart months={MONTHS} />);
    const line = container.querySelector('.recharts-area-curve');
    const grid = container.querySelector('.recharts-cartesian-grid line');
    expect(line).toHaveAttribute('stroke', '#06d6a0');
    expect(grid).toHaveAttribute('stroke', 'rgba(7, 59, 76, 0.08)');

    switchTo('dark');

    expect(line).toHaveAttribute('stroke', '#06d6a0');
    expect(grid).toHaveAttribute('stroke', 'rgba(205, 216, 219, 0.08)');
  });

  it('draws the axis labels and the bars in the mode colours', () => {
    const { container } = render(<DealsChart months={MONTHS} />);
    const bar = container.querySelector('.recharts-bar-rectangle path');
    const tick = container.querySelector('.recharts-cartesian-axis-tick-value');
    expect(bar).toHaveAttribute('fill', '#118ab2');
    expect(tick).toHaveAttribute('fill', 'rgba(7, 59, 76, 0.7)');

    switchTo('dark');

    expect(tick).toHaveAttribute('fill', 'rgba(205, 216, 219, 0.7)');
  });

  it('shades the tooltip cursor in the mode colour when the pointer is over the deals chart', async () => {
    const { container } = render(<DealsChart months={MONTHS} />);
    pointAt(container, 174);
    await screen.findByText('2 deals won');
    const cursor = container.querySelector('.recharts-tooltip-cursor');
    expect(cursor).toHaveAttribute('fill', 'rgba(7, 59, 76, 0.05)');

    switchTo('dark');

    expect(cursor).toHaveAttribute('fill', 'rgba(205, 216, 219, 0.08)');
  });
});

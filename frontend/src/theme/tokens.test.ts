import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrast, over, parseColor, readTokens, resolveColor, resolveToken, stack, type Tokens } from '../test/colors';

const tokensCss = readFileSync(path.join(__dirname, 'tokens.css'), 'utf8');
const light = readTokens(tokensCss, ':root');

// The light values as they were before dark mode, after var() references are followed. Light mode must not change.
const LIGHT_COLORS: Record<string, string> = {
  '--color-page': '#f0f4f5',
  '--color-panel': '#ffffff',
  '--color-ink': '#073b4c',
  '--color-midnight': '#073b4c',
  '--color-muted': 'rgba(7, 59, 76, 0.7)',
  '--color-mist': '#cdd8db',
  '--color-tint': 'rgba(7, 59, 76, 0.06)',
  '--color-sea': '#06d6a0',
  '--color-marigold': '#ffc145',
  '--color-coral': '#f78c6b',
  '--color-cerulean': '#118ab2',
  '--color-raspberry': '#ef476f',
  '--color-white': '#ffffff',
  '--color-on-alert': '#ffffff',
  '--color-on-cerulean': '#ffffff',
  '--color-lost': 'rgba(7, 59, 76, 0.15)',
  '--color-lead': 'rgba(7, 59, 76, 0.12)',
  '--color-activity': 'rgba(7, 59, 76, 0.06)',
  '--color-timeline-icon': '#f0f4f5',
  '--color-drop-column': 'rgba(6, 214, 160, 0.12)',
  '--color-drop-slot': 'rgba(6, 214, 160, 0.25)',
  '--color-strip-empty': 'rgba(255, 255, 255, 0.12)',
  '--color-grid': 'rgba(7, 59, 76, 0.08)',
  '--color-cursor': 'rgba(7, 59, 76, 0.05)',
  '--color-overlay': 'rgba(7, 59, 76, 0.35)',
  '--color-placeholder': '#757575',
  '--stage-new': '#06d6a0',
  '--stage-qualified': '#ffc145',
  '--stage-proposal': '#f78c6b',
  '--stage-negotiation': '#118ab2',
  '--stage-won': '#073b4c',
  '--stage-lost': 'rgba(7, 59, 76, 0.15)',
  '--stage-new-ink': '#073b4c',
  '--stage-qualified-ink': '#073b4c',
  '--stage-proposal-ink': '#073b4c',
  '--stage-negotiation-ink': '#ffffff',
  '--stage-won-ink': '#ffffff',
  '--stage-lost-ink': '#073b4c',
};

const LIGHT_OPACITIES: Record<string, string> = {
  '--opacity-figure': '0.8',
  '--opacity-note': '0.85',
};

const LIGHT_SHADOWS: Record<string, string> = {
  '--shadow-panel': '0 1px 2px rgba(7, 59, 76, 0.04), 0 10px 30px rgba(7, 59, 76, 0.06)',
  '--shadow-card': '0 1px 2px rgba(7, 59, 76, 0.06)',
  '--shadow-drag': '0 18px 40px rgba(7, 59, 76, 0.22)',
};

describe('light mode tokens', () => {
  it.each(Object.entries(LIGHT_COLORS))('%s keeps its light value', (name, expected) => {
    expect(resolveColor(light, name)).toEqual(parseColor(expected));
  });

  it.each(Object.entries(LIGHT_SHADOWS))('%s keeps its light shadow', (name, expected) => {
    expect(resolveToken(light, name)).toBe(expected);
  });

  it.each(Object.entries(LIGHT_OPACITIES))('%s keeps its light opacity', (name, expected) => {
    expect(Number(resolveToken(light, name))).toBe(Number(expected));
  });
});

const darkBlock = readTokens(tokensCss, ":root[data-theme='dark']");
// In dark mode the light declarations still apply, and the dark block overrides some of them.
const dark: Tokens = new Map([...light, ...darkBlock]);

describe('dark mode tokens', () => {
  it('defines every colour and shadow token that light mode defines, so none is missing', () => {
    const lightNames = [...light.keys()].filter((name) => /^--(color|shadow)-/.test(name));
    expect(lightNames.filter((name) => !darkBlock.has(name))).toEqual([]);
  });
});

// Dark mode contrast (spec 2.4, 3.5, decision 13). Each pair is the text colour as it is shown on its surface.
// The surface is painted in order from the bottom layer to the top, so translucent layers are composited.
interface ContrastPair {
  label: string;
  text: string;
  surface: string[];
  opacityToken?: string;
  minimum: number;
}

const BODY = 4.5;
const LARGE = 3;
const STAGES = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const;
const COLUMN = ['--color-page', '--color-tint'];

const BODY_TEXT: ContrastPair[] = [
  { label: 'text on the page', text: '--color-ink', surface: ['--color-page'], minimum: BODY },
  { label: 'text on a panel', text: '--color-ink', surface: ['--color-page', '--color-panel'], minimum: BODY },
  { label: 'muted text on the page', text: '--color-muted', surface: ['--color-page'], minimum: BODY },
  { label: 'muted text on a panel', text: '--color-muted', surface: ['--color-page', '--color-panel'], minimum: BODY },
  { label: 'text on a column', text: '--color-ink', surface: COLUMN, minimum: BODY },
  { label: 'muted text on a column', text: '--color-muted', surface: COLUMN, minimum: BODY },
  { label: 'placeholder text on the page', text: '--color-placeholder', surface: ['--color-page'], minimum: BODY },
  {
    label: 'text on a hovered row',
    text: '--color-ink',
    surface: ['--color-page', '--color-panel', '--color-tint'],
    minimum: BODY,
  },
  { label: 'hero label on Midnight', text: '--color-mist', surface: ['--color-midnight'], minimum: BODY },
  { label: 'hero figure on Midnight', text: '--color-white', surface: ['--color-midnight'], minimum: BODY },
  {
    label: 'Lead pill',
    text: '--color-ink',
    surface: ['--color-page', '--color-panel', '--color-lead'],
    minimum: BODY,
  },
  { label: 'Customer pill', text: '--color-midnight', surface: ['--color-sea'], minimum: BODY },
  { label: 'Due pill', text: '--color-midnight', surface: ['--color-marigold'], minimum: BODY },
  { label: 'Qualified pill', text: '--color-on-cerulean', surface: ['--color-cerulean'], minimum: BODY },
  { label: 'Late and Overdue pills', text: '--color-on-alert', surface: ['--color-raspberry'], minimum: BODY },
  { label: 'Add or Save button', text: '--color-midnight', surface: ['--color-sea'], minimum: BODY },
  { label: 'Edit button', text: '--color-midnight', surface: ['--color-marigold'], minimum: BODY },
  { label: 'Delete button', text: '--color-on-alert', surface: ['--color-raspberry'], minimum: BODY },
  { label: 'Won tile', text: '--color-midnight', surface: ['--color-sea'], minimum: BODY },
  { label: 'active rail link', text: '--color-midnight', surface: ['--color-sea'], minimum: BODY },
  { label: 'drop slot text', text: '--color-ink', surface: [...COLUMN, '--color-drop-slot'], minimum: BODY },
  { label: 'field error text', text: '--color-raspberry', surface: ['--color-page', '--color-panel'], minimum: BODY },
  ...STAGES.flatMap((stage): ContrastPair[] => [
    {
      label: `${stage} stage pill and column head`,
      text: `--stage-${stage}-ink`,
      surface: [...COLUMN, `--stage-${stage}`],
      minimum: BODY,
    },
    {
      label: `${stage} column count`,
      text: `--stage-${stage}-ink`,
      surface: [...COLUMN, `--stage-${stage}`],
      opacityToken: '--opacity-figure',
      minimum: BODY,
    },
    {
      label: `${stage} column note`,
      text: `--stage-${stage}-ink`,
      surface: [...COLUMN, `--stage-${stage}`],
      opacityToken: '--opacity-note',
      minimum: BODY,
    },
  ]),
];

// Large figures, and the focus ring, which must stand out from the surface around it (spec 3.5).
const LARGE_TEXT_AND_FOCUS: ContrastPair[] = [
  { label: 'expected revenue on Midnight', text: '--color-sea', surface: ['--color-midnight'], minimum: LARGE },
  { label: 'focus ring on the page', text: '--color-cerulean', surface: ['--color-page'], minimum: LARGE },
  { label: 'focus ring on a panel', text: '--color-cerulean', surface: ['--color-panel'], minimum: LARGE },
  { label: 'focus ring on Midnight', text: '--color-cerulean', surface: ['--color-midnight'], minimum: LARGE },
];

function contrastOf(tokens: Tokens, pair: ContrastPair): number {
  const surface = stack(pair.surface.map((name) => resolveColor(tokens, name)));
  const text = resolveColor(tokens, pair.text);
  const opacity = pair.opacityToken ? Number(resolveToken(tokens, pair.opacityToken)) : 1;
  const shown = over({ ...text, a: text.a * opacity }, surface);
  return contrast(shown, surface);
}

describe('dark mode contrast', () => {
  it.each(BODY_TEXT)('$label is at least 4.5:1', (pair) => {
    expect(contrastOf(dark, pair)).toBeGreaterThanOrEqual(pair.minimum);
  });

  it.each(LARGE_TEXT_AND_FOCUS)('$label is at least 3:1', (pair) => {
    expect(contrastOf(dark, pair)).toBeGreaterThanOrEqual(pair.minimum);
  });
});

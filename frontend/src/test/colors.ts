// Reads the colour tokens from tokens.css and works out contrast, so the theme tests can check the real values.

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

export type Tokens = Map<string, string>;

// The declarations in the block that starts with the selector. Comments are removed first.
export function readTokens(css: string, selector: string): Tokens {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const pattern = new RegExp(`${escapeRegExp(selector)}\\s*\\{([^}]*)\\}`);
  const block = pattern.exec(withoutComments);
  if (!block) throw new Error(`No block for ${selector}`);
  const tokens: Tokens = new Map();
  for (const declaration of block[1].split(';')) {
    const colon = declaration.indexOf(':');
    if (colon === -1) continue;
    tokens.set(declaration.slice(0, colon).trim(), declaration.slice(colon + 1).trim());
  }
  return tokens;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// The value of a token, with any var() reference followed to the value it names.
export function resolveToken(tokens: Tokens, name: string): string {
  const value = tokens.get(name);
  if (value === undefined) throw new Error(`No token ${name}`);
  const reference = /^var\((--[\w-]+)\)$/.exec(value);
  return reference ? resolveToken(tokens, reference[1]) : value;
}

export function resolveColor(tokens: Tokens, name: string): Rgba {
  return parseColor(resolveToken(tokens, name));
}

export function parseColor(value: string): Rgba {
  const text = value.trim().toLowerCase();
  if (text.startsWith('#')) return parseHex(text.slice(1));
  const functional = /^rgba?\((.*)\)$/.exec(text);
  if (!functional) throw new Error(`Not a colour: ${value}`);
  const [r, g, b, a = 1] = functional[1].split(',').map((part) => Number(part.trim()));
  return { r, g, b, a };
}

function parseHex(digits: string): Rgba {
  const full = digits.length === 3 ? [...digits].map((digit) => digit + digit).join('') : digits;
  const value = Number.parseInt(full, 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255, a: 1 };
}

// Lays a translucent colour over the one beneath it, the way the browser paints it.
export function over(top: Rgba, below: Rgba): Rgba {
  const a = top.a + below.a * (1 - top.a);
  const mix = (topChannel: number, belowChannel: number) =>
    (topChannel * top.a + belowChannel * below.a * (1 - top.a)) / a;
  return { r: mix(top.r, below.r), g: mix(top.g, below.g), b: mix(top.b, below.b), a };
}

// Stacks colours from the bottom layer to the top one, and returns the colour seen on screen.
export function stack(layers: Rgba[]): Rgba {
  return layers.slice(1).reduce((below, top) => over(top, below), layers[0]);
}

function luminance({ r, g, b }: Rgba): number {
  const linear = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

// The WCAG contrast ratio between two colours. Both must be opaque.
export function contrast(first: Rgba, second: Rgba): number {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

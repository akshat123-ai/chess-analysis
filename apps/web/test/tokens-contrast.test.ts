import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

interface ThemeTokens {
  [key: string]: string;
}

interface ParsedTokens {
  dark: ThemeTokens;
  light: ThemeTokens;
  prefersLight: ThemeTokens;
  boardThemes: { [theme: string]: ThemeTokens };
}

let parsedTokens: ParsedTokens;

function parseTokensCss(cssContent: string): ParsedTokens {
  const result: ParsedTokens = {
    dark: {},
    light: {},
    prefersLight: {},
    boardThemes: {},
  };

  const customPropRegex = /--([\w-]+)\s*:\s*([^;]+);/g;

  // :root block (dark theme)
  const rootMatch = cssContent.match(/:root\s*{([^}]+)}/s);
  if (rootMatch) {
    let m: RegExpExecArray | null;
    customPropRegex.lastIndex = 0;
    while ((m = customPropRegex.exec(rootMatch[1])) !== null) {
      result.dark[m[1]] = m[2].trim();
    }
  }

  // [data-theme="light"] block
  const lightMatch = cssContent.match(/\[data-theme="light"\]\s*{([^}]+)}/s);
  if (lightMatch) {
    let m: RegExpExecArray | null;
    customPropRegex.lastIndex = 0;
    while ((m = customPropRegex.exec(lightMatch[1])) !== null) {
      result.light[m[1]] = m[2].trim();
    }
  }

  // @media (prefers-color-scheme: light) → inner :root:not([data-theme="dark"]) block
  const prefersInnerMatch = cssContent.match(
    /@media\s*\(\s*prefers-color-scheme:\s*light\s*\)\s*{[\s\S]*?:root:not\(\[data-theme="dark"\]\)\s*{([^}]+)}/
  );
  if (prefersInnerMatch) {
    let m: RegExpExecArray | null;
    customPropRegex.lastIndex = 0;
    while ((m = customPropRegex.exec(prefersInnerMatch[1])) !== null) {
      result.prefersLight[m[1]] = m[2].trim();
    }
  }

  // [data-board-theme="..."] blocks
  const boardThemeRegex = /\[data-board-theme="([^"]+)"\]\s*{([^}]+)}/gs;
  let bm: RegExpExecArray | null;
  while ((bm = boardThemeRegex.exec(cssContent)) !== null) {
    const name = bm[1];
    result.boardThemes[name] = {};
    let pm: RegExpExecArray | null;
    customPropRegex.lastIndex = 0;
    while ((pm = customPropRegex.exec(bm[2])) !== null) {
      result.boardThemes[name][pm[1]] = pm[2].trim();
    }
  }

  return result;
}

interface ParsedColor {
  rgb: readonly [number, number, number];
  alpha: number;
}

function parseColor(color: string): ParsedColor | null {
  const t = color.trim();
  const hex = t.match(/^#([0-9a-fA-F]{3,8})$/);
  if (hex) {
    const h = hex[1];
    if (h.length === 3) return { rgb: [parseInt(h[0]+h[0],16), parseInt(h[1]+h[1],16), parseInt(h[2]+h[2],16)], alpha: 1 };
    if (h.length === 4) return { rgb: [parseInt(h[0]+h[0],16), parseInt(h[1]+h[1],16), parseInt(h[2]+h[2],16)], alpha: parseInt(h[3]+h[3],16)/255 };
    if (h.length === 8) return { rgb: [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)], alpha: parseInt(h.slice(6,8),16)/255 };
    return { rgb: [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)], alpha: 1 };
  }
  const rgba = t.match(/^rgba?\(\s*(\d+)\s*[,]\s*(\d+)\s*[,]\s*(\d+)\s*(?:[,]\s*([\d.]+)\s*)?\)$/);
  if (rgba) return { rgb: [parseInt(rgba[1],10), parseInt(rgba[2],10), parseInt(rgba[3],10)], alpha: rgba[4] ? parseFloat(rgba[4]) : 1 };
  const named: Record<string, [number,number,number]> = { white:[255,255,255], black:[0,0,0] };
  if (named[t.toLowerCase()]) return { rgb: named[t.toLowerCase()], alpha: 1 };
  return null;
}

function compositeOver(fg: ParsedColor, bg: ParsedColor): readonly [number, number, number] {
  const a = fg.alpha;
  return [
    Math.round(fg.rgb[0] * a + bg.rgb[0] * (1 - a)),
    Math.round(fg.rgb[1] * a + bg.rgb[1] * (1 - a)),
    Math.round(fg.rgb[2] * a + bg.rgb[2] * (1 - a)),
  ] as const;
}

function getTokenColorComposited(tokens: ThemeTokens, name: string, bgName: string): readonly [number, number, number] | null {
  const raw = tokens[name];
  if (!raw) return null;
  const resolved = resolveVarRefs(tokens, raw);
  const fg = parseColor(resolved);
  if (!fg) return null;
  const bgRaw = tokens[bgName];
  if (!bgRaw) return null;
  const bgResolved = resolveVarRefs(tokens, bgRaw);
  const bg = parseColor(bgResolved);
  if (!bg) return fg.rgb; // fallback to opaque
  if (fg.alpha >= 1) return fg.rgb;
  return compositeOver(fg, bg);
}

function relativeLuminance(rgb: readonly [number, number, number]): number {
  const [r, g, b] = rgb.map(c => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(c1: readonly [number, number, number], c2: readonly [number, number, number]): number {
  const l1 = relativeLuminance(c1), l2 = relativeLuminance(c2);
  const lighter = Math.max(l1, l2), darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function resolveVarRefs(tokens: ThemeTokens, value: string): string {
  let resolved = value.trim();
  for (let i = 0; i < 10; i++) {
    const vm = resolved.match(/var\(--([\w-]+)\)/);
    if (!vm) break;
    const refVal = tokens[vm[1]];
    if (!refVal) break;
    resolved = resolved.replace(vm[0], refVal.trim());
  }
  return resolved;
}

function getTokenColor(tokens: ThemeTokens, name: string): readonly [number, number, number] | null {
  const raw = tokens[name];
  if (!raw) return null;
  const pc = parseColor(resolveVarRefs(tokens, raw));
  return pc ? pc.rgb : null;
}

describe('D-05: WCAG AA Contrast Assertions from tokens.css', () => {
  beforeAll(() => {
    const cssPath = resolve(__dirname, '../src/styles/tokens.css');
    parsedTokens = parseTokensCss(readFileSync(cssPath, 'utf-8'));
  });

  it('parses dark theme tokens', () => {
    expect(Object.keys(parsedTokens.dark).length).toBeGreaterThan(0);
    expect(parsedTokens.dark['surface-0']).toBeDefined();
    expect(parsedTokens.dark['text-primary']).toBeDefined();
  });

  it('parses light theme tokens', () => {
    expect(Object.keys(parsedTokens.light).length).toBeGreaterThan(0);
    expect(parsedTokens.light['surface-0']).toBeDefined();
  });

  it('parses prefers-light theme tokens', () => {
    expect(Object.keys(parsedTokens.prefersLight).length).toBeGreaterThan(0);
  });

  it('parses board theme tokens', () => {
    for (const name of ['green', 'brown', 'blue']) {
      expect(parsedTokens.boardThemes[name]).toBeDefined();
      expect(Object.keys(parsedTokens.boardThemes[name]).length).toBeGreaterThan(0);
    }
  });

  function runContrastChecks(tokens: ThemeTokens, label: string) {
    const failures: string[] = [];

    // Standard text tokens on surface backgrounds (4.5:1 WCAG AA normal text)
    const textTokens = ['text-primary', 'text-secondary', 'text-muted'];
    const surfaceTokens = ['surface-0', 'surface-1', 'surface-2', 'surface-3'];

    for (const tt of textTokens) {
      for (const st of surfaceTokens) {
        const tc = getTokenColorComposited(tokens, tt, st);
        const sc = getTokenColorComposited(tokens, st, st); // surface on itself = opaque
        if (!tc || !sc) continue;
        const r = contrastRatio(tc, sc);
        if (r < 4.5) failures.push(`[${label}] ${tt} on ${st}: ${r.toFixed(2)}:1 (< 4.5:1)`);
      }
    }

    // accent-text is used on the accent background (e.g. button labels), not on surfaces
    const accentText = getTokenColorComposited(tokens, 'accent-text', 'accent');
    const accentBg = getTokenColorComposited(tokens, 'accent', 'accent');
    if (accentText && accentBg) {
      const r = contrastRatio(accentText, accentBg);
      if (r < 4.5) failures.push(`[${label}] accent-text on accent: ${r.toFixed(2)}:1 (< 4.5:1)`);
    }

    return failures;
  }

  function runClassContrastChecks(tokens: ThemeTokens, label: string) {
    const classTokens = [
      'class-brilliant','class-great','class-best','class-excellent','class-good',
      'class-inaccuracy','class-mistake','class-blunder','class-missed-win','class-forced','class-book',
    ];
    const badgeSurfaces = ['surface-1', 'surface-2'];
    const failures: string[] = [];

    for (const ct of classTokens) {
      for (const st of badgeSurfaces) {
        const cc = getTokenColorComposited(tokens, ct, st);
        const sc = getTokenColorComposited(tokens, st, st);
        if (!cc || !sc) continue;
        const r = contrastRatio(cc, sc);
        if (r < 4.5) failures.push(`[${label}] ${ct} on ${st}: ${r.toFixed(2)}:1 (< 4.5:1)`);
      }
    }
    return failures;
  }

  function runGraphicContrastChecks(tokens: ThemeTokens, label: string) {
    const failures: string[] = [];

    // Graphic/UI tokens: check against the surfaces where they are actually rendered
    const graphicTokens: Array<{ token: string; backgrounds: string[] }> = [
      // Graph elements render on surface-1/surface-2
      { token: 'graph-curve', backgrounds: ['surface-1', 'surface-2'] },
      { token: 'graph-cursor', backgrounds: ['surface-1', 'surface-2'] },
      // Status colors appear as text/icons on surface-1
      { token: 'success', backgrounds: ['surface-1'] },
      { token: 'warning', backgrounds: ['surface-1'] },
      { token: 'danger', backgrounds: ['surface-1'] },
    ];

    for (const { token, backgrounds } of graphicTokens) {
      for (const bg of backgrounds) {
        const gc = getTokenColorComposited(tokens, token, bg);
        const bc = getTokenColorComposited(tokens, bg, bg);
        if (!gc || !bc) continue;
        const r = contrastRatio(gc, bc);
        if (r < 3.0) failures.push(`[${label}] ${token} on ${bg}: ${r.toFixed(2)}:1 (< 3:1)`);
      }
    }

    // Focus ring: accent color is the visible ring portion (4px outer ring)
    // Check against surface-0 and surface-1 (primary focus-ring contexts)
    for (const bg of ['surface-0', 'surface-1']) {
      const accent = getTokenColorComposited(tokens, 'accent', bg);
      const bc = getTokenColorComposited(tokens, bg, bg);
      if (!accent || !bc) continue;
      const r = contrastRatio(accent, bc);
      if (r < 3.0) failures.push(`[${label}] accent (focus-ring) on ${bg}: ${r.toFixed(2)}:1 (< 3:1)`);
    }
    return failures;
  }

  it('dark theme: text tokens meet 4.5:1 on all surfaces', () => {
    const failures = runContrastChecks(parsedTokens.dark, 'dark');
    expect(failures, failures.join('\n')).toHaveLength(0);
  });

  it('dark theme: class badge tokens meet 4.5:1 on badge surfaces', () => {
    const failures = runClassContrastChecks(parsedTokens.dark, 'dark');
    expect(failures, failures.join('\n')).toHaveLength(0);
  });

  it('dark theme: graphic/UI tokens meet 3:1 on relevant backgrounds', () => {
    const failures = runGraphicContrastChecks(parsedTokens.dark, 'dark');
    expect(failures, failures.join('\n')).toHaveLength(0);
  });

  it('light theme: text tokens meet 4.5:1 on all surfaces', () => {
    const failures = runContrastChecks(parsedTokens.light, 'light');
    expect(failures, failures.join('\n')).toHaveLength(0);
  });

  it('light theme: class badge tokens meet 4.5:1 on badge surfaces', () => {
    const failures = runClassContrastChecks(parsedTokens.light, 'light');
    expect(failures, failures.join('\n')).toHaveLength(0);
  });

  it('light theme: graphic/UI tokens meet 3:1 on relevant backgrounds', () => {
    const failures = runGraphicContrastChecks(parsedTokens.light, 'light');
    expect(failures, failures.join('\n')).toHaveLength(0);
  });

  it('prefers-light theme: text tokens meet 4.5:1 on all surfaces', () => {
    const failures = runContrastChecks(parsedTokens.prefersLight, 'prefers-light');
    expect(failures, failures.join('\n')).toHaveLength(0);
  });

  it('prefers-light theme: class badge tokens meet 4.5:1 on badge surfaces', () => {
    const failures = runClassContrastChecks(parsedTokens.prefersLight, 'prefers-light');
    expect(failures, failures.join('\n')).toHaveLength(0);
  });

  it('prefers-light theme: graphic/UI tokens meet 3:1 on relevant backgrounds', () => {
    const failures = runGraphicContrastChecks(parsedTokens.prefersLight, 'prefers-light');
    expect(failures, failures.join('\n')).toHaveLength(0);
  });
});
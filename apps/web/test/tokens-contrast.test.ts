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

function parseColor(color: string): [number, number, number] | null {
  const t = color.trim();
  const hex = t.match(/^#([0-9a-fA-F]{3,8})$/);
  if (hex) {
    const h = hex[1];
    if (h.length === 3) return [parseInt(h[0]+h[0],16), parseInt(h[1]+h[1],16), parseInt(h[2]+h[2],16)];
    if (h.length === 4) return [parseInt(h[0]+h[0],16), parseInt(h[1]+h[1],16), parseInt(h[2]+h[2],16)];
    return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
  }
  const rgb = t.match(/^rgba?\(\s*(\d+)\s*[,]\s*(\d+)\s*[,]\s*(\d+)\s*(?:[,]\s*[\d.]+\s*)?\)$/);
  if (rgb) return [parseInt(rgb[1],10), parseInt(rgb[2],10), parseInt(rgb[3],10)];
  const named: Record<string, [number,number,number]> = { white:[255,255,255], black:[0,0,0] };
  return named[t.toLowerCase()] || null;
}

function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map(c => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(c1: [number, number, number], c2: [number, number, number]): number {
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

function getTokenColor(tokens: ThemeTokens, name: string): [number, number, number] | null {
  const raw = tokens[name];
  if (!raw) return null;
  return parseColor(resolveVarRefs(tokens, raw));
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
        const tc = getTokenColor(tokens, tt);
        const sc = getTokenColor(tokens, st);
        if (!tc || !sc) continue;
        const r = contrastRatio(tc, sc);
        if (r < 4.5) failures.push(`[${label}] ${tt} on ${st}: ${r.toFixed(2)}:1 (< 4.5:1)`);
      }
    }

    // accent-text is used on the accent background (e.g. button labels), not on surfaces
    const accentText = getTokenColor(tokens, 'accent-text');
    const accentBg = getTokenColor(tokens, 'accent');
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
        const cc = getTokenColor(tokens, ct);
        const sc = getTokenColor(tokens, st);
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
      // Premove highlights appear on board squares; check against surface-2 (panel context)
      { token: 'premove-from', backgrounds: ['surface-2'] },
      { token: 'premove-to', backgrounds: ['surface-2'] },
      { token: 'premove-from-ring', backgrounds: ['surface-2'] },
      { token: 'premove-to-ring', backgrounds: ['surface-2'] },
      // Graph elements render on surface-1/surface-2
      { token: 'graph-curve', backgrounds: ['surface-1', 'surface-2'] },
      { token: 'graph-cursor', backgrounds: ['surface-1', 'surface-2'] },
      // Status colors appear as text/icons on surface-1
      { token: 'success', backgrounds: ['surface-1'] },
      { token: 'warning', backgrounds: ['surface-1'] },
      { token: 'danger', backgrounds: ['surface-1'] },
    ];

    for (const { token, backgrounds } of graphicTokens) {
      const gc = getTokenColor(tokens, token);
      if (!gc) continue;
      for (const bg of backgrounds) {
        const bc = getTokenColor(tokens, bg);
        if (!bc) continue;
        const r = contrastRatio(gc, bc);
        if (r < 3.0) failures.push(`[${label}] ${token} on ${bg}: ${r.toFixed(2)}:1 (< 3:1)`);
      }
    }

    // Focus ring: accent color is the visible ring portion (4px outer ring)
    // Check against surface-0 and surface-1 (primary focus-ring contexts)
    const accent = getTokenColor(tokens, 'accent');
    if (accent) {
      for (const bg of ['surface-0', 'surface-1']) {
        const bc = getTokenColor(tokens, bg);
        if (!bc) continue;
        const r = contrastRatio(accent, bc);
        if (r < 3.0) failures.push(`[${label}] accent (focus-ring) on ${bg}: ${r.toFixed(2)}:1 (< 3:1)`);
      }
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
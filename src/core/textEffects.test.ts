import { describe, expect, it } from 'vite-plus/test';
import indexHtml from '../../index.html?raw';
import { collapseTypewriterSegments } from './textEffects';

/** Splits an element's inner HTML into text-node segments (`<br>` → null), like createTypewriter's walk. */
function segmentsOf(innerHtml: string): (string | null)[] {
  const segments: (string | null)[] = [];
  for (const part of innerHtml.split(/(<[^>]+>)/)) {
    if (/^<br\b/i.test(part)) segments.push(null);
    else if (!part.startsWith('<')) segments.push(part);
  }
  return segments;
}

const typed = (segments: (string | null)[]): string =>
  collapseTypewriterSegments(segments).join('');

describe('createTypewriter whitespace collapsing', () => {
  it('collapses newline + indentation runs to a single space', () => {
    expect(typed(['\n          It rises in the Alps\n          and flows east\n        '])).toBe(
      'It rises in the Alps and flows east',
    );
  });

  it('collapses whitespace across inline element boundaries without losing word gaps', () => {
    // `flows <span>464 km</span> east,\n   <span>dark</span>` → whitespace on both sides of tags
    const segments = [
      '\n    flows ',
      '464 km',
      ' east, through\n          ',
      ' dark water.',
      '\n  ',
    ];
    const out = collapseTypewriterSegments(segments);
    expect(out.join('')).toBe('flows 464 km east, through dark water.');
    expect(out[3]).toBe('dark water.'); // duplicate space after the previous segment is dropped
  });

  it('keeps per-segment alignment (one output string per text node)', () => {
    const segments = ['  a  ', '  ', 'b'];
    const out = collapseTypewriterSegments(segments);
    expect(out).toEqual(['a ', '', 'b']);
  });

  it('drops whitespace around <br> line breaks', () => {
    expect(collapseTypewriterSegments(['one  ', null, '  two'])).toEqual(['one', '', 'two']);
  });

  it('preserves non-collapsible spaces such as NBSP and thin spaces', () => {
    expect(typed(['400 km   x'])).toBe('400 km  x');
  });

  it.each(['rTxt1', 'p02', 't3a', 't3b', 't05', 't08', 't09', 't10'])(
    'never types formatter whitespace in pretty-printed #%s',
    (id) => {
      const match = indexHtml.match(
        new RegExp(`<(p|h\\d)\\b[^>]*\\bid="${id}"[^>]*>([\\s\\S]*?)</\\1>`),
      );
      expect(match).not.toBeNull();
      const text = typed(segmentsOf(match?.[2] ?? ''));
      expect(text.length).toBeGreaterThan(0);
      expect(text).not.toMatch(/[\t\n\r\f]/);
      expect(text).not.toMatch(/ {2}/);
      expect(text).toBe(text.trim());
    },
  );
});

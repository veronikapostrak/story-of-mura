import { describe, expect, it } from 'vite-plus/test';
import { AUDIO_TRACKS, trackForSection } from './audio';
import { COATS } from './coats';
import { ARCHIVE_LABELS } from './labels';
import { PEOPLE } from './people';
import { WORK_SLIDES } from './work';
import { clamp, formatCaptionNoBreak, lerp, segment } from '../core/dom';

describe('content datasets', () => {
  it('preserves all 26 Chapter 04 work slides with unique ids', () => {
    expect(WORK_SLIDES).toHaveLength(26);
    const ids = new Set(WORK_SLIDES.map((s) => s.id));
    expect(ids.size).toBe(26);
  });

  it('preserves all 8 Chapter 05 coats with price equivalents', () => {
    expect(COATS).toHaveLength(8);
    for (const coat of COATS) {
      expect(coat.name.length).toBeGreaterThan(0);
      expect(coat.originalPrice).toContain('~');
      expect(coat.equivalent2026).toContain('€');
    }
  });

  it('preserves all 16 Chapter 09 portraits with valid layout metrics', () => {
    expect(PEOPLE).toHaveLength(16);
    for (const p of PEOPLE) {
      expect(p.heightVh).toBeGreaterThan(0);
      expect(p.bottomVh).toBeGreaterThan(0);
      expect(p.overlap).toBeGreaterThan(0);
    }
  });

  it('preserves all 60 Chapter 14 archive labels with valid orientations', () => {
    expect(ARCHIVE_LABELS).toHaveLength(60);
    const ids = new Set(ARCHIVE_LABELS.map((l) => l.id));
    expect(ids.size).toBe(60);
    for (const label of ARCHIVE_LABELS) {
      expect(['P', 'L']).toContain(label.orientation);
    }
  });

  it('maps sections to the expected ambient audio tracks', () => {
    expect(Object.keys(AUDIO_TRACKS)).toEqual(['river', 'factory', 'nostalgic']);
    expect(trackForSection('c01')).toBe('river');
    expect(trackForSection('c02')).toBe('factory');
    expect(trackForSection('c04')).toBe('factory');
    expect(trackForSection('c08')).toBeNull();
    expect(trackForSection('c13')).toBe('nostalgic');
    expect(trackForSection('c15')).toBe('nostalgic');
  });
});

describe('core helpers', () => {
  it('clamps, interpolates, and computes normalized segments accurately', () => {
    expect(clamp(-2, 0, 1)).toBe(0);
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(0.4, 0, 1)).toBe(0.4);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
    expect(segment(0.5, 0.25, 0.75)).toBe(0.5);
    expect(segment(0.1, 0.25, 0.75)).toBe(0);
  });

  it('prevents orphan line breaks before "• YEAR" captions', () => {
    expect(formatCaptionNoBreak('Video advertisement Muralisti • 1982')).toBe(
      'Video advertisement\u00a0Muralisti\u00a0•\u00a01982',
    );
  });
});

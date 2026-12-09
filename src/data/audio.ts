export type TrackId = 'river' | 'factory' | 'nostalgic';

export interface TrackConfig {
  src: string;
  volume: number;
}

export const AUDIO_TRACKS: Record<TrackId, TrackConfig> = {
  river: { src: 'assets/snd_river.mp3', volume: 0.55 },
  factory: { src: 'assets/snd_factory.mp3', volume: 0.4 },
  nostalgic: { src: 'assets/snd_nostalgic.mp3', volume: 0.5 },
};

const SECTION_TRACKS: Record<string, TrackId> = {
  c01: 'river',
  c02: 'factory',
  c03: 'factory',
  c04: 'factory',
  c13: 'nostalgic',
  c14: 'nostalgic',
  c15: 'nostalgic',
};

export function trackForSection(sectionId: string | null | undefined): TrackId | null {
  if (!sectionId) return null;
  return SECTION_TRACKS[sectionId] ?? null;
}

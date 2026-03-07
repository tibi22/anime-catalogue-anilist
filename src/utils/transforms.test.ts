import { calculateReleasedEpisodes, transformToStremioMeta } from './transforms';

describe('calculateReleasedEpisodes', () => {
  it('should return 0 for NOT_YET_RELEASED anime', () => {
    const result = calculateReleasedEpisodes({
      status: 'NOT_YET_RELEASED',
      episodes: 12,
      nextAiringEpisode: null
    });
    expect(result).toBe(0);
  });

  it('should return episode - 1 for RELEASING anime with nextAiringEpisode', () => {
    const result = calculateReleasedEpisodes({
      status: 'RELEASING',
      episodes: 12,
      nextAiringEpisode: { episode: 5, airingAt: Date.now() }
    });
    expect(result).toBe(4);
  });

  it('should return total episodes for FINISHED anime', () => {
    const result = calculateReleasedEpisodes({
      status: 'FINISHED',
      episodes: 12,
      nextAiringEpisode: null
    });
    expect(result).toBe(12);
  });

  it('should return episodes count for RELEASING without nextAiringEpisode', () => {
    const result = calculateReleasedEpisodes({
      status: 'RELEASING',
      episodes: 12,
      nextAiringEpisode: null
    });
    expect(result).toBe(12);
  });
});

describe('transformToStremioMeta', () => {
  it('should transform Anilist media to Stremio meta', () => {
    const media = {
      id: 123,
      idMal: 456,
      title: { english: 'Test Anime', romaji: 'Test Romaji' },
      description: 'Test description',
      coverImage: { extraLarge: 'https://example.com/cover.jpg' },
      episodes: 12,
      status: 'FINISHED',
      nextAiringEpisode: null
    };

    const result = transformToStremioMeta(media);

    expect(result.id).toBe('mal-456');
    expect(result.type).toBe('series');
    expect(result.name).toBe('Test Anime');
    expect(result.description).toContain('Test description');
    expect(result.poster).toBe('https://example.com/cover.jpg');
  });

  it('should use romaji title when english is not available', () => {
    const media = {
      id: 123,
      idMal: 456,
      title: { english: null, romaji: 'Test Romaji' },
      description: null,
      coverImage: { extraLarge: null },
      episodes: 12,
      status: 'FINISHED',
      nextAiringEpisode: null
    };

    const result = transformToStremioMeta(media);
    expect(result.name).toBe('Test Romaji');
  });

  it('should include released episode count in description', () => {
    const media = {
      id: 123,
      idMal: 456,
      title: { english: 'Test', romaji: 'Test' },
      description: 'Original description',
      coverImage: { extraLarge: null },
      episodes: 12,
      status: 'RELEASING',
      nextAiringEpisode: { episode: 5, airingAt: Date.now() }
    };

    const result = transformToStremioMeta(media);
    expect(result.description).toContain('4 episodes released');
  });
});

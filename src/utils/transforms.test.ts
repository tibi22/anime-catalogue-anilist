import { calculateReleasedEpisodes, transformToStremioMeta, parseAnimeId, formatAnimeId } from './transforms';
import * as animeMappings from '../services/anime-mappings';

// Mock the anime-mappings module
jest.mock('../services/anime-mappings');

describe('parseAnimeId', () => {
  it('should parse kitsu:{id} format', () => {
    const result = parseAnimeId('kitsu:10740');
    expect(result.type).toBe('kitsu');
    expect(result.id).toBe(10740);
    expect(result.original).toBe('kitsu:10740');
  });

  it('should parse kitsu-{id} format for backward compatibility', () => {
    const result = parseAnimeId('kitsu-10740');
    expect(result.type).toBe('kitsu');
    expect(result.id).toBe(10740);
    expect(result.original).toBe('kitsu-10740');
  });

  it('should parse mal-{id} format with malId field', () => {
    const result = parseAnimeId('mal-30276');
    expect(result.type).toBe('mal');
    expect(result.id).toBe(30276);
    expect(result.malId).toBe(30276);
    expect(result.original).toBe('mal-30276');
  });

  it('should parse anilist-{id} format with anilistId field', () => {
    const result = parseAnimeId('anilist-21');
    expect(result.type).toBe('anilist');
    expect(result.id).toBe(21);
    expect(result.anilistId).toBe(21);
    expect(result.original).toBe('anilist-21');
  });

  it('should parse tt{imdbId} format', () => {
    const result = parseAnimeId('tt4508902');
    expect(result.type).toBe('imdb');
    expect(result.id).toBe('tt4508902');
    expect(result.original).toBe('tt4508902');
  });

  it('should parse plain numeric ID as MAL ID for backward compatibility', () => {
    const result = parseAnimeId('30276');
    expect(result.type).toBe('mal');
    expect(result.id).toBe(30276);
    expect(result.malId).toBe(30276);
    expect(result.original).toBe('30276');
  });

  it('should throw error for invalid format', () => {
    expect(() => parseAnimeId('invalid-format')).toThrow('Unable to parse anime ID');
  });

  it('should throw error for non-numeric mal ID', () => {
    expect(() => parseAnimeId('mal-abc')).toThrow('Unable to parse anime ID');
  });

  it('should throw error for non-numeric kitsu ID with hyphen', () => {
    expect(() => parseAnimeId('kitsu-abc')).toThrow('Unable to parse anime ID');
  });

  it('should throw error for non-numeric kitsu ID with colon', () => {
    expect(() => parseAnimeId('kitsu:abc')).toThrow('Unable to parse anime ID');
  });
});

describe('parseAnimeId with reverse lookup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should perform reverse lookup for IMDB ID', () => {
    // Mock database response
    (animeMappings.getMappingsByImdbId as jest.Mock).mockReturnValue({
      anilistId: 21,
      malId: 30276,
      imdbId: 'tt4508902',
      kitsuId: 10740
    });

    const result = parseAnimeId('tt4508902');

    expect(result.type).toBe('imdb');
    expect(result.id).toBe('tt4508902');
    expect(result.anilistId).toBe(21);
    expect(result.malId).toBe(30276);
    expect(animeMappings.getMappingsByImdbId).toHaveBeenCalledWith('tt4508902');
  });

  it('should handle IMDB reverse lookup failure gracefully', () => {
    // Mock database returning null
    (animeMappings.getMappingsByImdbId as jest.Mock).mockReturnValue(null);

    const result = parseAnimeId('tt9999999');

    expect(result.type).toBe('imdb');
    expect(result.id).toBe('tt9999999');
    expect(result.anilistId).toBeUndefined();
    expect(result.malId).toBeUndefined();
  });

  it('should perform reverse lookup for Kitsu ID (colon format)', () => {
    // Mock database response
    (animeMappings.getMappingsByKitsuId as jest.Mock).mockReturnValue({
      anilistId: 21,
      malId: 30276,
      imdbId: 'tt4508902',
      kitsuId: 10740
    });

    const result = parseAnimeId('kitsu:10740');

    expect(result.type).toBe('kitsu');
    expect(result.id).toBe(10740);
    expect(result.anilistId).toBe(21);
    expect(result.malId).toBe(30276);
    expect(animeMappings.getMappingsByKitsuId).toHaveBeenCalledWith(10740);
  });

  it('should perform reverse lookup for Kitsu ID (hyphen format)', () => {
    // Mock database response
    (animeMappings.getMappingsByKitsuId as jest.Mock).mockReturnValue({
      anilistId: 21,
      malId: 30276,
      imdbId: 'tt4508902',
      kitsuId: 10740
    });

    const result = parseAnimeId('kitsu-10740');

    expect(result.type).toBe('kitsu');
    expect(result.id).toBe(10740);
    expect(result.anilistId).toBe(21);
    expect(result.malId).toBe(30276);
    expect(animeMappings.getMappingsByKitsuId).toHaveBeenCalledWith(10740);
  });

  it('should handle Kitsu reverse lookup failure gracefully', () => {
    // Mock database returning null
    (animeMappings.getMappingsByKitsuId as jest.Mock).mockReturnValue(null);

    const result = parseAnimeId('kitsu:9999999');

    expect(result.type).toBe('kitsu');
    expect(result.id).toBe(9999999);
    expect(result.anilistId).toBeUndefined();
    expect(result.malId).toBeUndefined();
  });
});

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

describe('formatAnimeId with database lookup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return IMDB ID when available (highest priority)', () => {
    (animeMappings.getMappingsByAnilistId as jest.Mock).mockReturnValue({
      anilistId: 21,
      malId: 30276,
      imdbId: 'tt4508902',
      kitsuId: 10740
    });

    const result = formatAnimeId({ id: 21, idMal: 30276 });

    expect(result).toBe('tt4508902');
    expect(animeMappings.getMappingsByAnilistId).toHaveBeenCalledWith(21);
  });

  it('should return Kitsu ID when IMDB not available', () => {
    (animeMappings.getMappingsByAnilistId as jest.Mock).mockReturnValue({
      anilistId: 21,
      malId: 30276,
      imdbId: null,
      kitsuId: 10740
    });

    const result = formatAnimeId({ id: 21, idMal: 30276 });

    expect(result).toBe('kitsu:10740');
  });

  it('should return MAL ID when IMDB and Kitsu not available', () => {
    (animeMappings.getMappingsByAnilistId as jest.Mock).mockReturnValue({
      anilistId: 21,
      malId: 30276,
      imdbId: null,
      kitsuId: null
    });

    const result = formatAnimeId({ id: 21, idMal: 30276 });

    expect(result).toBe('mal-30276');
  });

  it('should return Anilist ID when no mappings found', () => {
    (animeMappings.getMappingsByAnilistId as jest.Mock).mockReturnValue(null);

    const result = formatAnimeId({ id: 21, idMal: null });

    expect(result).toBe('anilist-21');
  });

  it('should try MAL lookup if Anilist lookup fails', () => {
    (animeMappings.getMappingsByAnilistId as jest.Mock).mockReturnValue(null);
    (animeMappings.getMappingsByMalId as jest.Mock).mockReturnValue({
      anilistId: 21,
      malId: 30276,
      imdbId: 'tt4508902',
      kitsuId: 10740
    });

    const result = formatAnimeId({ id: 21, idMal: 30276 });

    expect(result).toBe('tt4508902');
    expect(animeMappings.getMappingsByMalId).toHaveBeenCalledWith(30276);
  });

  it('should handle database errors gracefully', () => {
    (animeMappings.getMappingsByAnilistId as jest.Mock).mockReturnValue(null);
    (animeMappings.getMappingsByMalId as jest.Mock).mockReturnValue(null);

    const result = formatAnimeId({ id: 21, idMal: 30276 });

    // Falls back to MAL ID
    expect(result).toBe('mal-30276');
  });
});

describe('transformToStremioMeta', () => {
  it('should transform Anilist media to Stremio meta', () => {
    // Mock database to return null so it uses MAL ID
    (animeMappings.getMappingsByAnilistId as jest.Mock).mockReturnValue(null);
    (animeMappings.getMappingsByMalId as jest.Mock).mockReturnValue(null);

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

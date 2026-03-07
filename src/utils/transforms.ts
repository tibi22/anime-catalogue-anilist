import { StremioMeta } from '../types';
import { getMappingsByImdbId, getMappingsByKitsuId, getMappingsByAnilistId, getMappingsByMalId } from '../services/anime-mappings';

interface AnilistMedia {
  id: number;
  idMal: number | null;
  title: {
    english: string | null;
    romaji: string | null;
  };
  description: string | null;
  coverImage: {
    extraLarge: string | null;
  };
  episodes: number | null;
  status: string;
  nextAiringEpisode: {
    episode: number;
    airingAt: number;
  } | null;
}

export function calculateReleasedEpisodes(media: {
  status: string;
  episodes: number | null;
  nextAiringEpisode: { episode: number; airingAt: number } | null;
}): number {
  switch (media.status) {
    case 'NOT_YET_RELEASED':
      return 0;
    case 'RELEASING':
    case 'HIATUS':
      if (media.nextAiringEpisode) {
        return media.nextAiringEpisode.episode - 1;
      }
      return media.episodes ?? 0;
    case 'FINISHED':
    case 'CANCELLED':
      return media.episodes ?? 0;
    default:
      return 0;
  }
}

export function formatAnimeId(media: { id: number; idMal: number | null }): string {
  // Query database using Anilist ID or MAL ID
  const mappings = getMappingsByAnilistId(media.id) ||
                   (media.idMal ? getMappingsByMalId(media.idMal) : null);

  // Apply priority: IMDB → Kitsu → MAL → Anilist
  if (mappings?.imdbId) {
    return mappings.imdbId; // Already formatted as tt{id}
  }

  if (mappings?.kitsuId) {
    return `kitsu:${mappings.kitsuId}`;
  }

  if (media.idMal) {
    return `mal-${media.idMal}`;
  }

  return `anilist-${media.id}`;
}

export function transformToStremioMeta(media: AnilistMedia): StremioMeta {
  const releasedEpisodes = calculateReleasedEpisodes(media);
  const title = media.title.english || media.title.romaji || `Anime ${media.id}`;

  let description = media.description || '';

  // Strip HTML tags from description
  description = description.replace(/<[^>]*>/g, '');

  // Add episode info to description
  if (releasedEpisodes > 0) {
    description = `${releasedEpisodes} episodes released\n\n${description}`;
  }

  return {
    id: formatAnimeId(media),
    type: 'series',
    name: title,
    poster: media.coverImage.extraLarge || undefined,
    description: description || undefined
  };
}

export interface ParsedAnimeId {
  type: 'mal' | 'anilist' | 'kitsu' | 'imdb';
  id: number | string;
  original: string;
  // Reverse-lookup fields for Anilist API queries:
  anilistId?: number;
  malId?: number;
}

export function parseAnimeId(id: string): ParsedAnimeId {
  // Handle mal-{id}
  if (id.startsWith('mal-')) {
    const numId = parseInt(id.substring(4), 10);
    if (!isNaN(numId)) {
      return { type: 'mal', id: numId, original: id, malId: numId };
    }
  }

  // Handle anilist-{id}
  if (id.startsWith('anilist-')) {
    const numId = parseInt(id.substring(8), 10);
    if (!isNaN(numId)) {
      return { type: 'anilist', id: numId, original: id, anilistId: numId };
    }
  }

  // Handle kitsu:{id} (colon separator)
  if (id.startsWith('kitsu:')) {
    const numId = parseInt(id.substring(6), 10);
    if (!isNaN(numId)) {
      const mappings = getMappingsByKitsuId(numId);
      return {
        type: 'kitsu',
        id: numId,
        original: id,
        anilistId: mappings?.anilistId,
        malId: mappings?.malId
      };
    }
  }

  // Handle kitsu-{id} (hyphen separator - backward compatibility)
  if (id.startsWith('kitsu-')) {
    const numId = parseInt(id.substring(6), 10);
    if (!isNaN(numId)) {
      const mappings = getMappingsByKitsuId(numId);
      return {
        type: 'kitsu',
        id: numId,
        original: id,
        anilistId: mappings?.anilistId,
        malId: mappings?.malId
      };
    }
  }

  // Handle tt{imdbId}
  if (id.startsWith('tt')) {
    const mappings = getMappingsByImdbId(id);
    return {
      type: 'imdb',
      id: id,
      original: id,
      anilistId: mappings?.anilistId,
      malId: mappings?.malId
    };
  }

  // Default: assume it's a plain MAL ID (for backward compatibility)
  const numId = parseInt(id, 10);
  if (!isNaN(numId)) {
    return { type: 'mal', id: numId, original: id, malId: numId };
  }

  throw new Error(`Unable to parse anime ID: ${id}`);
}

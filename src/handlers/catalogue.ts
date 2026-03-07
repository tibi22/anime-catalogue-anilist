import { gql } from '@apollo/client/core';
import { createAnilistClient } from '../services/anilist-client';
import { cacheService } from '../services/cache';
import { transformToStremioMeta } from '../utils/transforms';
import { logger } from '../utils/logger';
import { StremioMeta, LIST_TYPES } from '../types';

const USER_ANIME_LIST_QUERY = gql`
  query UserAnimeList($userId: Int!, $status: MediaListStatus!, $page: Int!, $perPage: Int!) {
    Page(page: $page, perPage: $perPage) {
      mediaList(userId: $userId, type: ANIME, status: $status, sort: UPDATED_TIME_DESC) {
        media {
          id
          idMal
          title {
            english
            romaji
          }
          description
          coverImage {
            extraLarge
          }
          episodes
          nextAiringEpisode {
            airingAt
            episode
          }
          status
        }
      }
      pageInfo {
        hasNextPage
        total
      }
    }
  }
`;

interface AnimeWithMeta extends StremioMeta {
  status?: string;
  nextAiringEpisode?: { episode: number; airingAt: number } | null;
}

export function sortByLatestEpisode(metas: AnimeWithMeta[]): AnimeWithMeta[] {
  return [...metas].sort((a, b) => {
    // If both are finished/cancelled, keep original order
    if (['FINISHED', 'CANCELLED'].includes(a.status || '') &&
        ['FINISHED', 'CANCELLED'].includes(b.status || '')) {
      return 0;
    }

    // Calculate latest episode release time
    const getLatestRelease = (meta: AnimeWithMeta): number => {
      if (meta.nextAiringEpisode) {
        // Estimate last release as 7 days before next airing
        return meta.nextAiringEpisode.airingAt - (7 * 24 * 60 * 60);
      }
      return 0;
    };

    const aTime = getLatestRelease(a);
    const bTime = getLatestRelease(b);

    return bTime - aTime; // Descending order (newest first)
  });
}

export async function fetchCatalogue(
  userId: number,
  accessToken: string,
  listType: string,
  skip: number = 0
): Promise<{ metas: StremioMeta[] }> {
  const listConfig = LIST_TYPES[listType];

  if (!listConfig) {
    throw new Error(`Invalid list type: ${listType}`);
  }

  const page = Math.floor(skip / 100) + 1;
  const cacheKey = cacheService.generateKey(`user${userId}`, listType, page);

  // Check cache
  const cached = cacheService.get<{ metas: StremioMeta[] }>(cacheKey);
  if (cached) {
    logger.info(`Cache hit for ${listType} page ${page}`);
    return cached;
  }

  // Fetch from Anilist
  logger.info(`Fetching ${listType} page ${page} from Anilist for user ${userId}`);

  const client = createAnilistClient(accessToken);

  try {
    const { data, errors } = await client.query({
      query: USER_ANIME_LIST_QUERY,
      variables: {
        userId,
        status: listConfig.anilistStatus,
        page,
        perPage: 100
      }
    });

    if (errors) {
      logger.error('GraphQL errors:', errors);
      throw new Error('Failed to fetch from Anilist');
    }

    if (!data?.Page?.mediaList) {
      return { metas: [] };
    }

    // Transform and enrich with metadata for sorting
    const metasWithMeta: AnimeWithMeta[] = data.Page.mediaList
      .filter((item: any) => item.media)
      .map((item: any) => {
        const meta = transformToStremioMeta(item.media);
        return {
          ...meta,
          status: item.media.status,
          nextAiringEpisode: item.media.nextAiringEpisode
        };
      });

    // Sort by latest episode
    const sortedMetas = sortByLatestEpisode(metasWithMeta);

    // Remove temporary metadata
    const cleanMetas: StremioMeta[] = sortedMetas.map(meta => {
      const { status, nextAiringEpisode, ...cleanMeta } = meta;
      return cleanMeta;
    });

    const result = { metas: cleanMetas };

    // Cache result
    cacheService.set(cacheKey, result);

    logger.info(`Fetched ${cleanMetas.length} items for ${listType} page ${page}`);
    return result;
  } catch (error: any) {
    logger.error(`Error fetching catalogue: ${error.message}`, error);
    throw error;
  }
}

import { gql } from '@apollo/client/core';
import { createAnilistClient } from '../services/anilist-client';
import { logger } from '../utils/logger';
import { StremioMeta } from '../types';
import { calculateReleasedEpisodes } from '../utils/transforms';

const ANIME_DETAILS_QUERY = gql`
  query AnimeDetails($malId: Int, $anilistId: Int) {
    Media(idMal: $malId, id: $anilistId, type: ANIME) {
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
      bannerImage
      episodes
      nextAiringEpisode {
        airingAt
        episode
      }
      status
      startDate {
        year
        month
        day
      }
      genres
      averageScore
      studios(isMain: true) {
        nodes {
          name
        }
      }
    }
  }
`;

export async function fetchMeta(
  accessToken: string,
  type: string,
  id: string
): Promise<{ meta: any }> {
  logger.info(`Fetching meta for ${type}:${id}`);

  // Parse ID - could be MAL ID or Anilist ID
  const numericId = parseInt(id, 10);

  if (isNaN(numericId)) {
    throw new Error(`Invalid ID: ${id}`);
  }

  const client = createAnilistClient(accessToken);

  try {
    // Try as MAL ID first (most common from our catalogues)
    const { data, errors } = await client.query({
      query: ANIME_DETAILS_QUERY,
      variables: {
        malId: numericId
      }
    });

    if (errors) {
      logger.error('GraphQL errors:', errors);
      throw new Error('Failed to fetch from Anilist');
    }

    if (!data?.Media) {
      // Try as Anilist ID if MAL ID didn't work
      const retryResult = await client.query({
        query: ANIME_DETAILS_QUERY,
        variables: {
          anilistId: numericId
        }
      });

      if (retryResult.errors || !retryResult.data?.Media) {
        throw new Error('Anime not found');
      }

      return buildMetaResponse(retryResult.data.Media);
    }

    return buildMetaResponse(data.Media);
  } catch (error: any) {
    logger.error(`Error fetching meta: ${error.message}`, error);
    throw error;
  }
}

function buildMetaResponse(media: any): { meta: any } {
  const releasedEpisodes = calculateReleasedEpisodes(media);
  const totalEpisodes = media.episodes || releasedEpisodes || 1; // Fallback to at least 1
  const title = media.title.english || media.title.romaji || `Anime ${media.id}`;

  logger.debug(`Building meta for ${title}: released=${releasedEpisodes}, total=${totalEpisodes}, status=${media.status}`);

  // Strip HTML from description
  let description = media.description || '';
  description = description.replace(/<[^>]*>/g, '');

  // Build start date string
  let released = '';
  if (media.startDate?.year) {
    const year = media.startDate.year;
    const month = media.startDate.month ? String(media.startDate.month).padStart(2, '0') : '01';
    const day = media.startDate.day ? String(media.startDate.day).padStart(2, '0') : '01';
    released = `${year}-${month}-${day}`;
  }

  // Build videos array (episodes)
  // Use releasedEpisodes if available, otherwise use total episodes
  const episodeCount = releasedEpisodes > 0 ? releasedEpisodes : totalEpisodes;
  const videos = [];
  for (let i = 1; i <= episodeCount; i++) {
    videos.push({
      id: `${media.idMal || media.id}:${i}`,
      title: `Episode ${i}`,
      season: 1,
      episode: i,
      released: released // Use anime start date as approximation
    });
  }

  logger.debug(`Created ${videos.length} video entries`);

  const meta: any = {
    id: (media.idMal || media.id).toString(),
    type: 'series',
    name: title,
    poster: media.coverImage?.extraLarge,
    background: media.bannerImage,
    description,
    releaseInfo: `${releasedEpisodes}/${media.episodes || '?'} episodes`,
    videos
  };

  // Add optional fields
  if (released) {
    meta.released = released;
  }

  if (media.genres?.length) {
    meta.genres = media.genres;
  }

  if (media.averageScore) {
    meta.imdbRating = (media.averageScore / 10).toFixed(1);
  }

  if (media.studios?.nodes?.length) {
    meta.cast = media.studios.nodes.map((s: any) => s.name);
  }

  logger.info(`Built meta for ${title}: ${videos.length} episodes in videos array`);
  logger.debug(`Meta response:`, JSON.stringify({ meta }, null, 2));

  return { meta };
}

import { gql } from '@apollo/client/core';
import { createAnilistClient } from '../services/anilist-client';
import { logger } from '../utils/logger';
import { StremioMeta } from '../types';
import { calculateReleasedEpisodes, parseAnimeId, formatAnimeId } from '../utils/transforms';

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

  // Parse ID format (mal-{id}, anilist-{id}, kitsu-{id}, tt{imdbId}, or plain number)
  let parsedId;
  try {
    parsedId = parseAnimeId(id);
    logger.debug(`Parsed ID: type=${parsedId.type}, id=${parsedId.id}`);
  } catch (error: any) {
    logger.error(`Failed to parse ID: ${id}`, error);
    throw new Error(`Invalid ID format: ${id}`);
  }

  const client = createAnilistClient(accessToken);

  try {
    // Query with the appropriate ID field
    const variables: any = {};

    // Use reverse-lookup fields if available (for IMDB/Kitsu IDs)
    if (parsedId.anilistId) {
      variables.anilistId = parsedId.anilistId;
    } else if (parsedId.malId) {
      variables.malId = parsedId.malId;
    } else if (parsedId.type === 'mal') {
      // Fallback for direct MAL ID
      variables.malId = parsedId.id;
    } else if (parsedId.type === 'anilist') {
      // Fallback for direct Anilist ID
      variables.anilistId = parsedId.id;
    }

    // If we still don't have an ID to query, throw error
    if (!variables.anilistId && !variables.malId) {
      throw new Error(`Unable to query Anilist API: no Anilist or MAL ID found for ${parsedId.original}`);
    }

    logger.debug(`Querying Anilist with variables:`, variables);

    const { data, errors } = await client.query({
      query: ANIME_DETAILS_QUERY,
      variables
    });

    if (errors) {
      logger.error('GraphQL errors:', errors);
      throw new Error('Failed to fetch from Anilist');
    }

    if (!data?.Media) {
      throw new Error(`Anime not found for ${parsedId.type} ID: ${parsedId.id}`);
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
  const animeId = formatAnimeId(media);
  const videos = [];
  for (let i = 1; i <= episodeCount; i++) {
    videos.push({
      id: `${animeId}:1:${i}`,
      title: `Episode ${i}`,
      season: 1,
      episode: i,
      released: released // Use anime start date as approximation
    });
  }

  logger.debug(`Created ${videos.length} video entries with ID format: ${animeId}`);

  const meta: any = {
    id: animeId,
    type: 'series',
    name: title,
    poster: media.coverImage?.extraLarge,
    background: media.bannerImage,
    description,
    releaseInfo: `${releasedEpisodes}/${totalEpisodes || '?'} episodes`,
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

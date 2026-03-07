import { StremioMeta } from '../types';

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
    id: media.idMal?.toString() || media.id.toString(),
    type: 'series',
    name: title,
    poster: media.coverImage.extraLarge || undefined,
    description: description || undefined
  };
}

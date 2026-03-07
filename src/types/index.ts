import { MetaDetail } from 'stremio-addon-sdk';

export interface StremioMeta extends MetaDetail {
  id: string;
  type: 'Anilist';
  name: string;
  poster?: string;
  description?: string;
  releaseInfo?: string;
  runtime?: string;
  genres?: string[];
}

export interface AnilistListType {
  stremioId: string;
  anilistStatus: 'CURRENT' | 'PLANNING' | 'COMPLETED';
  displayName: string;
}

export const LIST_TYPES: Record<string, AnilistListType> = {
  'anilist-watching': {
    stremioId: 'anilist-watching',
    anilistStatus: 'CURRENT',
    displayName: 'Watching'
  },
  'anilist-planning': {
    stremioId: 'anilist-planning',
    anilistStatus: 'PLANNING',
    displayName: 'Planning'
  },
  'anilist-completed': {
    stremioId: 'anilist-completed',
    anilistStatus: 'COMPLETED',
    displayName: 'Completed'
  }
};

export interface CatalogueRequest {
  type: string;
  id: string;
  extra: {
    skip?: number;
  };
}

export interface TokenStorage {
  accessToken: string;
  userId: number;
  userName: string;
  createdAt: Date;
}

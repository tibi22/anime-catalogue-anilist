import { addonBuilder } from 'stremio-addon-sdk';
import { LIST_TYPES } from './types';
import { fetchCatalogue } from './handlers/catalogue';
import { fetchMeta } from './handlers/meta';
import { logger } from './utils/logger';
import { getRequestContext } from './auth/context';

const manifest = {
  id: 'community.anilist.catalogue',
  version: '1.0.0',
  name: 'AnimeCatalogue for Anilist',
  description: 'Access your Anilist anime lists (Watching, Planning, Completed) in Stremio',
  resources: ['catalog' as const, 'meta' as const],
  types: ['Anilist' as const],
  catalogs: [
    {
      id: LIST_TYPES['anilist-watching'].stremioId,
      type: 'Anilist' as const,
      name: LIST_TYPES['anilist-watching'].displayName,
      extra: [{ name: 'skip' as const, isRequired: false }]
    },
    {
      id: LIST_TYPES['anilist-planning'].stremioId,
      type: 'Anilist' as const,
      name: LIST_TYPES['anilist-planning'].displayName,
      extra: [{ name: 'skip' as const, isRequired: false }]
    },
    {
      id: LIST_TYPES['anilist-completed'].stremioId,
      type: 'Anilist' as const,
      name: LIST_TYPES['anilist-completed'].displayName,
      extra: [{ name: 'skip' as const, isRequired: false }]
    }
  ]
};

const builder = new addonBuilder(manifest);

builder.defineCatalogHandler(async (args: any) => {
  // Get auth context from AsyncLocalStorage (set by middleware)
  const context = getRequestContext();

  if (!context) {
    logger.error('Catalogue request without authentication context');
    throw new Error('Authentication required');
  }

  const { userId, accessToken } = context;
  const skip = parseInt(args.extra?.skip || '0', 10);

  logger.info(`Catalogue request: ${args.id}, skip: ${skip}, user: ${userId}`);

  try {
    const result = await fetchCatalogue(
      userId,
      accessToken,
      args.id,
      skip
    );

    return result;
  } catch (error: any) {
    logger.error(`Catalogue error: ${error.message}`, error);

    // Handle Anilist rate limits
    if (error.message?.includes('rate limit')) {
      const rateLimitError: any = new Error('Anilist rate limit exceeded');
      rateLimitError.statusCode = 429;
      throw rateLimitError;
    }

    throw error;
  }
});

builder.defineMetaHandler(async (args: any) => {
  // Get auth context from AsyncLocalStorage (set by middleware)
  const context = getRequestContext();

  if (!context) {
    logger.error('Meta request without authentication context');
    throw new Error('Authentication required');
  }

  const { accessToken } = context;

  logger.info(`Meta request: ${args.type}:${args.id}`);

  try {
    const result = await fetchMeta(
      accessToken,
      args.type,
      args.id
    );

    return result;
  } catch (error: any) {
    logger.error(`Meta error: ${error.message}`, error);

    // Handle Anilist rate limits
    if (error.message?.includes('rate limit')) {
      const rateLimitError: any = new Error('Anilist rate limit exceeded');
      rateLimitError.statusCode = 429;
      throw rateLimitError;
    }

    throw error;
  }
});

export { builder, manifest };

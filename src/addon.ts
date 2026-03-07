import { addonBuilder } from 'stremio-addon-sdk';
import { LIST_TYPES } from './types';
import { fetchCatalogue } from './handlers/catalogue';
import { logger } from './utils/logger';
import { AuthenticatedRequest } from './auth/middleware';

const manifest = {
  id: 'community.anilist.catalogue',
  version: '1.0.0',
  name: 'AnimeCatalogue for Anilist',
  description: 'Access your Anilist anime lists (Watching, Planning, Completed) in Stremio',
  resources: ['catalog' as const],
  types: ['series' as const],
  catalogs: [
    {
      id: LIST_TYPES['anilist-watching'].stremioId,
      type: 'series' as const,
      name: LIST_TYPES['anilist-watching'].displayName,
      extra: [{ name: 'skip' as const, isRequired: false }]
    },
    {
      id: LIST_TYPES['anilist-planning'].stremioId,
      type: 'series' as const,
      name: LIST_TYPES['anilist-planning'].displayName,
      extra: [{ name: 'skip' as const, isRequired: false }]
    },
    {
      id: LIST_TYPES['anilist-completed'].stremioId,
      type: 'series' as const,
      name: LIST_TYPES['anilist-completed'].displayName,
      extra: [{ name: 'skip' as const, isRequired: false }]
    }
  ]
};

const builder = new addonBuilder(manifest);

// Type assertion: the SDK types don't include req parameter,
// but the SDK internally passes it (undocumented)
(builder.defineCatalogHandler as any)(async (args: any, req?: any) => {
  // Access auth data from res.locals (set by middleware)
  const res = req?.res || req?.app?.response;
  const userId = res?.locals?.userId || req?.userId;
  const accessToken = res?.locals?.accessToken || req?.accessToken;

  if (!userId || !accessToken) {
    logger.error('Catalogue request without authentication', {
      hasReq: !!req,
      hasRes: !!res,
      hasLocals: !!(res?.locals),
      userId: userId,
      accessToken: accessToken ? 'present' : 'missing'
    });
    throw new Error('Authentication required');
  }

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

export { builder, manifest };

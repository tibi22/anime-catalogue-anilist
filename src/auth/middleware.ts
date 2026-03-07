import { Request, Response, NextFunction } from 'express';
import { tokenStore } from './storage';
import { logger } from '../utils/logger';
import { setRequestContext } from './context';

export interface AuthenticatedRequest extends Request {
  configId?: string;
  accessToken?: string;
  userId?: number;
}

export function extractConfigId(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  // Extract configId from route parameter (when mounted under /:configId)
  const configId = (req.params as any).configId;

  if (!configId) {
    logger.error('No configId found in request params');
    res.status(404).json({ error: 'Configuration not found. Please authenticate first.' });
    return;
  }

  const tokenData = tokenStore.get(configId);

  if (!tokenData) {
    logger.warn(`Invalid config ID: ${configId}`);
    res.status(404).json({ error: 'Configuration not found. Please authenticate first.' });
    return;
  }

  req.configId = configId;
  req.accessToken = tokenData.accessToken;
  req.userId = tokenData.userId;

  // Store in AsyncLocalStorage for Stremio SDK handler access
  setRequestContext({
    configId,
    userId: tokenData.userId,
    accessToken: tokenData.accessToken
  });

  logger.debug(`Authenticated request for user ${tokenData.userName}`);
  next();
}

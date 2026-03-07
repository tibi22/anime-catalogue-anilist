import { Request, Response, NextFunction } from 'express';
import { tokenStore } from './storage';
import { logger } from '../utils/logger';

export interface AuthenticatedRequest extends Request {
  configId?: string;
  accessToken?: string;
  userId?: number;
}

export function extractConfigId(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  // Extract configId from path like /:configId/manifest.json or /:configId/catalogue/...
  const pathParts = req.path.split('/').filter(p => p);

  if (pathParts.length === 0) {
    next();
    return;
  }

  const potentialConfigId = pathParts[0];

  // Check if it's a valid config ID (not a public route or browser asset)
  if (potentialConfigId === 'auth' || potentialConfigId === 'health' || potentialConfigId === 'favicon.ico') {
    next();
    return;
  }

  const tokenData = tokenStore.get(potentialConfigId);

  if (!tokenData) {
    logger.warn(`Invalid config ID: ${potentialConfigId}`);
    res.status(404).json({ error: 'Configuration not found. Please authenticate first.' });
    return;
  }

  req.configId = potentialConfigId;
  req.accessToken = tokenData.accessToken;
  req.userId = tokenData.userId;

  logger.debug(`Authenticated request for user ${tokenData.userName}`);
  next();
}

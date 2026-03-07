import NodeCache from 'node-cache';
import { config } from '../config';
import { logger } from '../utils/logger';

export class CacheService {
  private cache: NodeCache;

  constructor(ttlSeconds?: number) {
    this.cache = new NodeCache({
      stdTTL: ttlSeconds || config.cache.ttlSeconds,
      checkperiod: 120,
      useClones: false
    });

    this.cache.on('expired', (key: string) => {
      logger.debug(`Cache key expired: ${key}`);
      this.delete(key)
    });
  }

  set<T>(key: string, value: T): void {
    this.cache.set(key, value);
    logger.debug(`Cache set: ${key}`);
  }

  get<T>(key: string): T | null {
    const value = this.cache.get<T>(key);
    if (value) {
      logger.debug(`Cache hit: ${key}`);
      return value;
    }
    logger.debug(`Cache miss: ${key}`);
    return null;
  }

  delete(key: string): void {
    this.cache.del(key);
    logger.debug(`Cache deleted: ${key}`);
  }

  clear(): void {
    this.cache.flushAll();
    logger.info('Cache cleared');
  }

  generateKey(configId: string, listType: string, page: number): string {
    return `${configId}:${listType}:${page}`;
  }
}

// Global singleton instance
export const cacheService = new CacheService();

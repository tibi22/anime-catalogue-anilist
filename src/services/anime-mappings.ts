import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { logger } from '../utils/logger';

export interface AnimeMappings {
  anilistId?: number;
  malId?: number;
  imdbId?: string;
  kitsuId?: number;
}

let db: Database.Database | null = null;

export function initDatabase(dbPath?: string): Database.Database | null {
  const defaultPath = path.join(__dirname, '../../data/anime_mappings.db');
  const finalPath = dbPath || defaultPath;

  try {
    if (!fs.existsSync(finalPath)) {
      logger.warn(`Database file not found at ${finalPath}`);
      return null;
    }

    db = new Database(finalPath, { readonly: true });
    logger.info('Anime mappings database initialized successfully');
    return db;
  } catch (error: any) {
    logger.error(`Failed to initialize database: ${error.message}`, error);
    return null;
  }
}

export function getMappingsByAnilistId(anilistId: number): AnimeMappings | null {
  // Placeholder - will implement in next task
  return null;
}

export function getMappingsByMalId(malId: number): AnimeMappings | null {
  // Placeholder - will implement in next task
  return null;
}

export function getMappingsByImdbId(imdbId: string): AnimeMappings | null {
  // Placeholder - will implement in next task
  return null;
}

export function getMappingsByKitsuId(kitsuId: number): AnimeMappings | null {
  // Placeholder - will implement in next task
  return null;
}

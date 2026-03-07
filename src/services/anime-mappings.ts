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

/**
 * Module-level database singleton.
 *
 * This module uses a singleton pattern for database management:
 * - initDatabase() opens/returns the database AND stores it in this variable
 * - Query functions (getMappingsByXxx) use this internal reference
 * - closeDatabase() properly cleans up the connection
 *
 * Rationale: Prevents multiple database connections and provides consistent
 * access across all query functions in this module.
 */
let db: Database.Database | null = null;

/**
 * Initializes the anime mappings database.
 *
 * @param dbPath - Optional path to database file. Defaults to data/anime_mappings.db
 * @returns Database instance if successful, null if file not found or initialization fails
 *
 * Note: This function both returns the database AND stores it internally for use
 * by query functions. Call closeDatabase() when done to clean up resources.
 */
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

/**
 * Closes the database connection and cleans up resources.
 *
 * Call this function when shutting down the application or when the database
 * is no longer needed. Safe to call multiple times.
 */
export function closeDatabase(): void {
  if (db) {
    db.close();
    db = null;
    logger.info('Anime mappings database closed');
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

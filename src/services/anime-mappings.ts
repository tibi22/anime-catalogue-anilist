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
 * Database row structure for anime table.
 *
 * Note: The database schema defines imdb_id as INTEGER, but the actual data
 * is stored as TEXT with "tt" prefix (e.g., "tt4508902"). This mismatch is
 * handled by treating it as string in the application layer.
 */
interface AnimeRow {
  anilist_id: number;
  mal_id: number | null;
  imdb_id: string | null;  // Schema says INTEGER but data is TEXT with "tt" prefix
  kitsu_id: number | null;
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

/**
 * Retrieves anime mappings by Anilist ID.
 *
 * @param anilistId - The Anilist anime ID
 * @returns AnimeMappings object if found, null otherwise
 */
export function getMappingsByAnilistId(anilistId: number): AnimeMappings | null {
  if (!db) {
    logger.debug('Database not initialized, skipping query');
    return null;
  }

  try {
    const stmt = db.prepare(`
      SELECT anilist_id, mal_id, imdb_id, kitsu_id
      FROM anime
      WHERE anilist_id = ?
    `);

    const row = stmt.get(anilistId) as AnimeRow | undefined;

    if (!row) {
      logger.debug(`No mappings found for Anilist ID: ${anilistId}`);
      return null;
    }

    return {
      anilistId: row.anilist_id,
      malId: row.mal_id ?? undefined,
      imdbId: row.imdb_id ?? undefined,
      kitsuId: row.kitsu_id ?? undefined
    };
  } catch (error: any) {
    logger.error(`Error querying by Anilist ID ${anilistId}: ${error.message}`, error);
    return null;
  }
}

/**
 * Retrieves anime mappings by MyAnimeList ID.
 *
 * @param malId - The MyAnimeList anime ID
 * @returns AnimeMappings object if found, null otherwise
 */
export function getMappingsByMalId(malId: number): AnimeMappings | null {
  if (!db) {
    logger.debug('Database not initialized, skipping query');
    return null;
  }

  try {
    const stmt = db.prepare(`
      SELECT anilist_id, mal_id, imdb_id, kitsu_id
      FROM anime
      WHERE mal_id = ?
    `);

    const row = stmt.get(malId) as AnimeRow | undefined;

    if (!row) {
      logger.debug(`No mappings found for MAL ID: ${malId}`);
      return null;
    }

    return {
      anilistId: row.anilist_id,
      malId: row.mal_id ?? undefined,
      imdbId: row.imdb_id ?? undefined,
      kitsuId: row.kitsu_id ?? undefined
    };
  } catch (error: any) {
    logger.error(`Error querying by MAL ID ${malId}: ${error.message}`, error);
    return null;
  }
}

/**
 * Retrieves anime mappings by IMDB ID.
 *
 * Note: Database schema defines imdb_id as INTEGER, but actual data is TEXT with "tt" prefix.
 * This function handles normalization and querying correctly.
 *
 * @param imdbId - The IMDB ID (with or without 'tt' prefix, e.g., 'tt4508902' or '4508902')
 * @returns AnimeMappings object if found, null otherwise
 */
export function getMappingsByImdbId(imdbId: string): AnimeMappings | null {
  if (!db) {
    logger.debug('Database not initialized, skipping query');
    return null;
  }

  try {
    // Normalize to always have "tt" prefix for database query
    let normalizedId: string;
    if (imdbId.startsWith('tt')) {
      normalizedId = imdbId;
    } else {
      // Validate that it's a numeric string
      if (!/^\d+$/.test(imdbId)) {
        logger.debug(`Invalid IMDB ID format: ${imdbId}`);
        return null;
      }
      normalizedId = `tt${imdbId}`;
    }

    const stmt = db.prepare(`
      SELECT anilist_id, mal_id, imdb_id, kitsu_id
      FROM anime
      WHERE imdb_id = ?
    `);

    const row = stmt.get(normalizedId) as AnimeRow | undefined;

    if (!row) {
      logger.debug(`No mappings found for IMDB ID: ${imdbId}`);
      return null;
    }

    return {
      anilistId: row.anilist_id,
      malId: row.mal_id ?? undefined,
      imdbId: row.imdb_id ?? undefined,
      kitsuId: row.kitsu_id ?? undefined
    };
  } catch (error: any) {
    logger.error(`Error querying by IMDB ID ${imdbId}: ${error.message}`, error);
    return null;
  }
}

/**
 * Retrieves anime mappings by Kitsu ID.
 *
 * @param kitsuId - The Kitsu anime ID
 * @returns AnimeMappings object if found, null otherwise
 */
export function getMappingsByKitsuId(kitsuId: number): AnimeMappings | null {
  if (!db) {
    logger.debug('Database not initialized, skipping query');
    return null;
  }

  try {
    const stmt = db.prepare(`
      SELECT anilist_id, mal_id, imdb_id, kitsu_id
      FROM anime
      WHERE kitsu_id = ?
    `);

    const row = stmt.get(kitsuId) as AnimeRow | undefined;

    if (!row) {
      logger.debug(`No mappings found for Kitsu ID: ${kitsuId}`);
      return null;
    }

    return {
      anilistId: row.anilist_id,
      malId: row.mal_id ?? undefined,
      imdbId: row.imdb_id ?? undefined,
      kitsuId: row.kitsu_id ?? undefined
    };
  } catch (error: any) {
    logger.error(`Error querying by Kitsu ID ${kitsuId}: ${error.message}`, error);
    return null;
  }
}

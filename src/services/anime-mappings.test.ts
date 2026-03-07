import { initDatabase, closeDatabase, getMappingsByAnilistId, getMappingsByMalId, getMappingsByImdbId, getMappingsByKitsuId } from './anime-mappings';
import fs from 'fs';
import path from 'path';
import os from 'os';

describe('anime-mappings service', () => {
  afterEach(() => {
    // Clean up database connection after each test to prevent resource leaks
    closeDatabase();
  });

  describe('initDatabase', () => {
    it('should initialize database successfully', () => {
      const db = initDatabase();
      expect(db).not.toBeNull();
    });

    it('should return null if database file missing', () => {
      // Mock path to non-existent file
      const db = initDatabase('non-existent.db');
      expect(db).toBeNull();
    });

    it('should handle corrupted database file gracefully', () => {
      // Create a temporary corrupted file
      const tempDir = os.tmpdir();
      const corruptedPath = path.join(tempDir, 'corrupted.db');

      try {
        // Write invalid content to simulate corruption
        fs.writeFileSync(corruptedPath, 'NOT A VALID SQLITE DATABASE');

        // better-sqlite3 may open the file but will fail on queries
        // This test verifies initialization doesn't crash the process
        const db = initDatabase(corruptedPath);

        // If db is opened, attempting to query should fail
        // For now, we just verify init doesn't throw
        // Query functions will be tested in Task 3
        expect(db).toBeDefined();
      } finally {
        // Clean up temporary file
        if (fs.existsSync(corruptedPath)) {
          fs.unlinkSync(corruptedPath);
        }
      }
    });
  });

  describe('closeDatabase', () => {
    it('should close database connection safely', () => {
      // Initialize database
      const db = initDatabase();
      expect(db).not.toBeNull();

      // Close it
      closeDatabase();

      // Should be safe to call multiple times
      closeDatabase();
    });

    it('should be safe to call when database not initialized', () => {
      // Should not throw
      expect(() => closeDatabase()).not.toThrow();
    });
  });

  describe('getMappingsByAnilistId', () => {
    beforeEach(() => {
      initDatabase();
    });

    it('should return mappings for known Anilist ID', () => {
      // One Punch Man - Anilist ID: 21087
      const result = getMappingsByAnilistId(21087);
      expect(result).not.toBeNull();
      expect(result?.anilistId).toBe(21087);
      expect(result?.malId).toBeTruthy();
    });

    it('should return null for unknown Anilist ID', () => {
      const result = getMappingsByAnilistId(999999999);
      expect(result).toBeNull();
    });

    it('should return null if database not initialized', () => {
      // Re-init with bad path
      closeDatabase();
      initDatabase('non-existent.db');
      const result = getMappingsByAnilistId(21);
      expect(result).toBeNull();
      // Re-init with good path for other tests
      closeDatabase();
      initDatabase();
    });
  });

  describe('getMappingsByMalId', () => {
    beforeEach(() => {
      initDatabase();
    });

    it('should return mappings for known MAL ID', () => {
      // One Punch Man - MAL ID: 30276
      const result = getMappingsByMalId(30276);
      expect(result).not.toBeNull();
      expect(result?.malId).toBe(30276);
      expect(result?.anilistId).toBeTruthy();
    });

    it('should return null for unknown MAL ID', () => {
      const result = getMappingsByMalId(999999999);
      expect(result).toBeNull();
    });

    it('should return null if database not initialized', () => {
      closeDatabase();
      initDatabase('non-existent.db');
      const result = getMappingsByMalId(30276);
      expect(result).toBeNull();
      closeDatabase();
      initDatabase();
    });
  });

  describe('getMappingsByImdbId', () => {
    beforeEach(() => {
      initDatabase();
    });

    it('should return mappings for known IMDB ID with tt prefix', () => {
      // One Punch Man - IMDB ID: tt4508902
      const result = getMappingsByImdbId('tt4508902');
      expect(result).not.toBeNull();
      expect(result?.imdbId).toBe('tt4508902');
      expect(result?.anilistId).toBeTruthy();
      expect(result?.malId).toBeTruthy();
    });

    it('should return mappings for known IMDB ID without tt prefix', () => {
      // Also accept numeric string
      const result = getMappingsByImdbId('4508902');
      expect(result).not.toBeNull();
      expect(result?.imdbId).toBe('tt4508902');
    });

    it('should return null for unknown IMDB ID', () => {
      const result = getMappingsByImdbId('tt99999999');
      expect(result).toBeNull();
    });

    it('should return null for invalid IMDB ID format', () => {
      const result = getMappingsByImdbId('invalid');
      expect(result).toBeNull();
    });

    it('should return null if database not initialized', () => {
      closeDatabase();
      initDatabase('non-existent.db');
      const result = getMappingsByImdbId('tt4508902');
      expect(result).toBeNull();
      closeDatabase();
      initDatabase();
    });
  });

  describe('getMappingsByKitsuId', () => {
    beforeEach(() => {
      initDatabase();
    });

    it('should return mappings for known Kitsu ID', () => {
      // One Punch Man - Kitsu ID: 10740
      const result = getMappingsByKitsuId(10740);
      expect(result).not.toBeNull();
      expect(result?.kitsuId).toBe(10740);
      expect(result?.anilistId).toBeTruthy();
      expect(result?.malId).toBeTruthy();
    });

    it('should return null for unknown Kitsu ID', () => {
      const result = getMappingsByKitsuId(999999999);
      expect(result).toBeNull();
    });

    it('should return null if database not initialized', () => {
      closeDatabase();
      initDatabase('non-existent.db');
      const result = getMappingsByKitsuId(10740);
      expect(result).toBeNull();
      closeDatabase();
      initDatabase();
    });
  });
});

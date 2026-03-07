import { initDatabase, closeDatabase } from './anime-mappings';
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
});

import { initDatabase } from './anime-mappings';

describe('anime-mappings service', () => {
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
  });
});

import { config } from './config';

describe('config', () => {
  it('should load all required environment variables', () => {
    expect(config.anilist.clientId).toBeDefined();
    expect(config.anilist.clientSecret).toBeDefined();
    expect(config.anilist.redirectUri).toBeDefined();
    expect(config.server.port).toBeGreaterThan(0);
    expect(config.server.baseUrl).toBeDefined();
    expect(config.cache.ttlSeconds).toBeGreaterThan(0);
  });

  it('should use default values when optional vars missing', () => {
    expect(config.logging.level).toBe('info');
  });
});

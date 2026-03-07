import { CacheService } from './cache';

describe('CacheService', () => {
  let cache: CacheService;

  beforeEach(() => {
    cache = new CacheService(1); // 1 second TTL for testing
  });

  it('should store and retrieve values', () => {
    const key = 'test-key';
    const value = { data: 'test' };

    cache.set(key, value);
    const retrieved = cache.get(key);

    expect(retrieved).toEqual(value);
  });

  it('should return null for non-existent keys', () => {
    const result = cache.get('non-existent');
    expect(result).toBeNull();
  });

  it('should generate correct cache keys', () => {
    const key = cache.generateKey('config123', 'watching', 1);
    expect(key).toBe('config123:watching:1');
  });

  it('should expire values after TTL', async () => {
    const key = 'expire-test';
    cache.set(key, 'value');

    expect(cache.get(key)).toBe('value');

    await new Promise(resolve => setTimeout(resolve, 1100));

    expect(cache.get(key)).toBeNull();
  });

  it('should clear all cache entries', () => {
    cache.set('key1', 'value1');
    cache.set('key2', 'value2');

    cache.clear();

    expect(cache.get('key1')).toBeNull();
    expect(cache.get('key2')).toBeNull();
  });
});

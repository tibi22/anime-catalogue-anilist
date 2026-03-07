import { TokenStore } from './storage';

describe('TokenStore', () => {
  let store: TokenStore;

  beforeEach(() => {
    store = new TokenStore();
  });

  it('should generate unique config IDs', () => {
    const id1 = store.generateConfigId();
    const id2 = store.generateConfigId();

    expect(id1).toBeTruthy();
    expect(id2).toBeTruthy();
    expect(id1).not.toBe(id2);
  });

  it('should store and retrieve tokens', () => {
    const configId = store.generateConfigId();
    const tokenData = {
      accessToken: 'test-token',
      userId: 123,
      userName: 'testuser',
      createdAt: new Date()
    };

    store.set(configId, tokenData);
    const retrieved = store.get(configId);

    expect(retrieved).toEqual(tokenData);
  });

  it('should return null for non-existent config ID', () => {
    const result = store.get('non-existent');
    expect(result).toBeNull();
  });

  it('should delete tokens', () => {
    const configId = store.generateConfigId();
    const tokenData = {
      accessToken: 'test-token',
      userId: 123,
      userName: 'testuser',
      createdAt: new Date()
    };

    store.set(configId, tokenData);
    expect(store.get(configId)).toEqual(tokenData);

    store.delete(configId);
    expect(store.get(configId)).toBeNull();
  });
});

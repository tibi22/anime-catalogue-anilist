import { createAnilistClient } from './anilist-client';

describe('createAnilistClient', () => {
  it('should create Apollo client with access token', () => {
    const client = createAnilistClient('test-token');
    expect(client).toBeDefined();
    expect(typeof client.query).toBe('function');
  });

  it('should create client without token', () => {
    const client = createAnilistClient();
    expect(client).toBeDefined();
  });
});

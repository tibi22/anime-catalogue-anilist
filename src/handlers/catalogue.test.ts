import { fetchCatalogue, sortByLatestEpisode } from './catalogue';

describe('sortByLatestEpisode', () => {
  it('should sort airing anime by latest episode date', () => {
    const now = Date.now() / 1000;
    const anime = [
      {
        id: '1',
        type: 'series' as const,
        name: 'Old Release',
        status: 'RELEASING',
        nextAiringEpisode: { episode: 5, airingAt: now - 14 * 24 * 60 * 60 }
      },
      {
        id: '2',
        type: 'series' as const,
        name: 'New Release',
        status: 'RELEASING',
        nextAiringEpisode: { episode: 3, airingAt: now + 1 * 24 * 60 * 60 }
      }
    ];

    const sorted = sortByLatestEpisode(anime);
    expect(sorted[0].name).toBe('New Release');
  });

  it('should keep finished anime in original order', () => {
    const anime = [
      { id: '1', type: 'series' as const, name: 'First', status: 'FINISHED', nextAiringEpisode: null },
      { id: '2', type: 'series' as const, name: 'Second', status: 'FINISHED', nextAiringEpisode: null }
    ];

    const sorted = sortByLatestEpisode(anime);
    expect(sorted[0].name).toBe('First');
    expect(sorted[1].name).toBe('Second');
  });
});

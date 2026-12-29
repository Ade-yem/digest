import { NEWS_SOURCES } from '@repo/shared';
import { NewsController } from './news.controller';

describe('NewsController', () => {
  it('returns all curated news sources including Nigerian & global outlets without leaking rssUrl', () => {
    const controller = new NewsController();
    const res = controller.getSources();

    expect(res.success).toBe(true);
    expect(res.data).toHaveLength(NEWS_SOURCES.length);

    const ids = res.data.map((s) => s.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'punch',
        'tribune',
        'vanguard',
        'premium-times',
        'channels-tv',
        'google-news-ng',
        'bbc-world',
        'bbc-africa',
        'al-jazeera',
        'cgtn-world',
        'cgtn-china',
        'cgtn-business',
        'cgtn-tech-sci',
      ]),
    );

    for (const source of res.data) {
      expect(source).not.toHaveProperty('rssUrl');
      expect(source.region === 'nigeria' || source.region === 'global').toBe(true);
    }
  });
});

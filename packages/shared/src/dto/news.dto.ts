export const NEWS_CONTENT_MODES = ['full_rss', 'scrape', 'headline_only'] as const;
export type NewsContentMode = (typeof NEWS_CONTENT_MODES)[number];

export const NEWS_REGIONS = ['nigeria', 'global'] as const;
export type NewsRegion = (typeof NEWS_REGIONS)[number];

export interface NewsSource {
  id: string;
  name: string;
  region: NewsRegion;
  category: 'general' | 'world' | 'business' | 'tech' | 'china' | 'africa';
  description: string;
  rssUrl: string;
  contentMode: NewsContentMode;
}

export type NewsSourcePublic = Omit<NewsSource, 'rssUrl'>;

export interface NewsItem {
  sourceId: string;
  sourceName: string;
  url: string;
  title: string;
  description: string;
  fullText?: string;
  publishedAt: string | null;
  contentMode: NewsContentMode;
  keyword?: string;
}

export const GOOGLE_NEWS_SEARCH_BASE_URL = 'https://news.google.com/rss/search';

export const NEWS_SOURCES: readonly NewsSource[] = [
  // Nigeria
  {
    id: 'punch',
    name: 'Punch Newspapers',
    region: 'nigeria',
    category: 'general',
    description: 'Latest Nigerian headlines, politics, and business news.',
    rssUrl: 'https://rss.punchng.com/v1/category/latest_news',
    contentMode: 'scrape',
  },
  {
    id: 'tribune',
    name: 'Nigerian Tribune',
    region: 'nigeria',
    category: 'general',
    description: 'Daily national coverage from Nigeria’s oldest surviving newspaper.',
    rssUrl: 'https://tribuneonlineng.com/feed/',
    contentMode: 'scrape',
  },
  {
    id: 'vanguard',
    name: 'Vanguard',
    region: 'nigeria',
    category: 'general',
    description: 'Breaking Nigerian news with full article text in feed.',
    rssUrl: 'https://www.vanguardngr.com/feed/',
    contentMode: 'full_rss',
  },
  {
    id: 'premium-times',
    name: 'Premium Times',
    region: 'nigeria',
    category: 'general',
    description: 'Investigative journalism and policy reporting across Nigeria.',
    rssUrl: 'https://premiumtimesng.com/feed/',
    contentMode: 'scrape',
  },
  {
    id: 'channels-tv',
    name: 'Channels TV',
    region: 'nigeria',
    category: 'general',
    description: 'Broadcast news updates and full stories from Channels Television.',
    rssUrl: 'https://www.channelstv.com/feed/',
    contentMode: 'full_rss',
  },
  {
    id: 'google-news-ng',
    name: 'Google News (Nigeria)',
    region: 'nigeria',
    category: 'general',
    description: 'Top aggregated headlines across Nigerian publications.',
    rssUrl: 'https://news.google.com/rss?hl=en-NG&gl=NG&ceid=NG:en',
    contentMode: 'headline_only',
  },
  // Global
  {
    id: 'bbc-world',
    name: 'BBC News — World',
    region: 'global',
    category: 'world',
    description: 'International breaking news and global affairs from BBC.',
    rssUrl: 'https://feeds.bbci.co.uk/news/world/rss.xml',
    contentMode: 'scrape',
  },
  {
    id: 'bbc-africa',
    name: 'BBC News — Africa',
    region: 'global',
    category: 'africa',
    description: 'Continental news and analysis focused on Africa.',
    rssUrl: 'https://feeds.bbci.co.uk/news/world/africa/rss.xml',
    contentMode: 'scrape',
  },
  {
    id: 'al-jazeera',
    name: 'Al Jazeera',
    region: 'global',
    category: 'world',
    description: 'In-depth international news, politics, and opinion.',
    rssUrl: 'https://www.aljazeera.com/xml/rss/all.xml',
    contentMode: 'scrape',
  },
  {
    id: 'cgtn-world',
    name: 'CGTN — World',
    region: 'global',
    category: 'world',
    description: 'Global news coverage with full text from CGTN.',
    rssUrl: 'https://www.cgtn.com/subscribe/rss/section/world.xml',
    contentMode: 'full_rss',
  },
  {
    id: 'cgtn-china',
    name: 'CGTN — China',
    region: 'global',
    category: 'china',
    description: 'News and policy updates from China with full text.',
    rssUrl: 'https://www.cgtn.com/subscribe/rss/section/china.xml',
    contentMode: 'full_rss',
  },
  {
    id: 'cgtn-business',
    name: 'CGTN — Business',
    region: 'global',
    category: 'business',
    description: 'Global markets, trade, and economic coverage.',
    rssUrl: 'https://www.cgtn.com/subscribe/rss/section/business.xml',
    contentMode: 'full_rss',
  },
  {
    id: 'cgtn-tech-sci',
    name: 'CGTN — Tech & Sci',
    region: 'global',
    category: 'tech',
    description: 'Technology, AI, science, and innovation reporting.',
    rssUrl: 'https://www.cgtn.com/subscribe/rss/section/tech-sci.xml',
    contentMode: 'full_rss',
  },
];

export const NEWS_SOURCE_IDS = NEWS_SOURCES.map((s) => s.id) as [string, ...string[]];

export const NEWS_SOURCE_MAP: ReadonlyMap<string, NewsSource> = new Map(
  NEWS_SOURCES.map((s) => [s.id, s]),
);

export function toPublicNewsSource(source: NewsSource): NewsSourcePublic {
  return {
    id: source.id,
    name: source.name,
    region: source.region,
    category: source.category,
    description: source.description,
    contentMode: source.contentMode,
  };
}

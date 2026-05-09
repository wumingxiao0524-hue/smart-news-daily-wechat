const { articles } = require('../data/news');

const FAVORITES_KEY = 'daily_news_favorites';
const HISTORY_KEY = 'daily_news_history';
const SUBSCRIBE_KEY = 'daily_news_subscribe_profile';
const NEWS_LIST_CATEGORY_KEY = 'daily_news_active_category';
const NEWS_LIST_KEYWORD_KEY = 'daily_news_active_keyword';
const CUSTOM_NEWS_KEY = 'daily_news_custom_articles';
const LIVE_NEWS_KEY = 'daily_news_live_articles';

// 课程设计中使用本地模拟数据承载“全网新闻”能力，便于无后端接口时直接运行。
// 若后续接入真实新闻 API，只需要替换这里的 extra 数据或 getHotRankArticles/searchNews 数据源。
const ARTICLE_EXTRAS = {
  'news-001': {
    originalUrl: 'https://news.qq.com/',
    heatScore: 986000,
    trend: 'up',
    heatSource: '腾讯新闻 · 百度热榜 · 微博热搜综合'
  },
  'news-002': {
    originalUrl: 'https://www.thepaper.cn/',
    heatScore: 821000,
    trend: 'up',
    heatSource: '澎湃新闻 · 校园资讯综合'
  },
  'news-003': {
    originalUrl: 'https://36kr.com/',
    heatScore: 765000,
    trend: 'flat',
    heatSource: '36氪 · 科技媒体综合'
  },
  'news-004': {
    originalUrl: 'https://www.cls.cn/',
    heatScore: 702000,
    trend: 'up',
    heatSource: '财联社 · 财经媒体综合'
  },
  'news-005': {
    originalUrl: 'https://news.qq.com/',
    heatScore: 638000,
    trend: 'flat',
    heatSource: '综合资讯平台'
  },
  'news-006': {
    originalUrl: 'https://www.ithome.com/',
    heatScore: 592000,
    trend: 'down',
    heatSource: 'IT之家 · 产品观察综合'
  },
  'news-007': {
    originalUrl: 'https://www.thepaper.cn/',
    heatScore: 488000,
    trend: 'up',
    heatSource: '城市资讯综合'
  },
  'news-008': {
    originalUrl: 'https://www.cls.cn/',
    heatScore: 432000,
    trend: 'flat',
    heatSource: '市场快讯综合'
  }
};

const LEGACY_CATEGORY_IDS = ['ai', 'tech', 'finance', 'campus'];
const TOPIC_PREFIX = 'topic-';

function getArticles() {
  const mergedArticles = articles
    .concat(readLiveArticleCache())
    .concat(getCustomArticles())
    .slice()
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  return mergedArticles.map((item, index) => enrichArticle(item, index));
}

function enrichArticle(article, index = 0) {
  const extra = ARTICLE_EXTRAS[article.id] || {};
  const fallbackHeat = Math.max(160000, 620000 - index * 36000);
  const heatScore = Number(article.heatScore || extra.heatScore || fallbackHeat);
  const trend = article.trend || extra.trend || (index % 3 === 0 ? 'up' : 'flat');
  const category = resolveArticleCategory(article);

  return {
    ...article,
    tags: article.tags || [],
    content: article.content || [],
    originalUrl: article.originalUrl || extra.originalUrl || 'https://news.qq.com/',
    heatScore,
    heatLabel: formatHeatLabel(heatScore),
    trend,
    trendText: getTrendText(trend),
    trendClass: `trend-${trend}`,
    heatSource: article.heatSource || extra.heatSource || '全网资讯热度综合',
    // 旧版示例数据里有 ai/tech/campus 等模板分类，这里统一转成新闻来源分类。
    category,
    categoryName: resolveArticleCategoryName(article, category)
  };
}

function resolveArticleCategory(article) {
  if (!article.category || LEGACY_CATEGORY_IDS.includes(article.category)) {
    return createCategoryId(article.source || article.title || 'news');
  }

  return article.category;
}

function resolveArticleCategoryName(article, categoryId) {
  if (article.categoryName) {
    return article.categoryName;
  }

  if (!article.category || LEGACY_CATEGORY_IDS.includes(article.category)) {
    return article.source || normalizeCategoryName(categoryId);
  }

  return article.source || normalizeCategoryName(categoryId);
}

function formatHeatLabel(score) {
  if (score >= 10000) {
    return `${(score / 10000).toFixed(1)}万`;
  }
  return `${score}`;
}

function getTrendText(trend) {
  const dict = {
    up: '热度上升',
    flat: '持续关注',
    down: '热度回落'
  };
  return dict[trend] || '持续关注';
}

function getCategoryName(categoryId) {
  if (categoryId === 'all') {
    return '最新汇总';
  }

  if (!categoryId) {
    return '推荐';
  }

  const article = getArticles().find(item => item.category === categoryId && item.categoryName);
  if (article) {
    return article.categoryName;
  }

  return normalizeCategoryName(categoryId);
}

function getCategories() {
  const categoryMap = {};
  const allArticles = getArticles();

  allArticles.forEach(item => {
    const id = item.category || createCategoryId(item.source || item.title || 'news');

    if (!categoryMap[id]) {
      categoryMap[id] = {
        id,
        name: item.categoryName || item.source || normalizeCategoryName(id),
        count: 0
      };
    }

    categoryMap[id].count += 1;
  });

  const dynamicCategories = Object.values(categoryMap)
    .sort((a, b) => b.count - a.count)
    .map(({ id, name }) => ({ id, name }));

  return [{ id: 'all', name: `最新${allArticles.length}条` }].concat(dynamicCategories);
}

function getArticleById(id) {
  return getArticles().find(item => item.id === id) || null;
}

function searchNews(keyword = '', categoryId = 'all') {
  const normalizedKeyword = keyword.trim().toLowerCase();

  return getArticles()
    .filter(item => categoryId === 'all' || item.category === categoryId)
    .filter(item => {
      if (!normalizedKeyword) {
        return true;
      }

      const haystack = [
        item.title,
        item.source,
        item.summary,
        item.aiSummary,
        item.aiAngle,
        item.category,
        item.tags.join(' ')
      ].join(' ').toLowerCase();

      return haystack.includes(normalizedKeyword);
    });
}

function getSearchHotKeywords() {
  const counter = {};

  getArticles().forEach(article => {
    (article.tags || []).forEach(tag => {
      if (!tag || tag.length > 12) {
        return;
      }

      counter[tag] = (counter[tag] || 0) + 1;
    });
  });

  return Object.keys(counter)
    .sort((a, b) => counter[b] - counter[a])
    .slice(0, 6);
}

function getSubscriptionTopics(limit = 30) {
  const topicMap = {};

  getArticles().forEach(article => {
    const baseWeight = Math.max(1, Math.round((article.heatScore || 100000) / 100000));

    collectTopic(topicMap, article.source, baseWeight + 1);
    (article.tags || []).forEach(tag => collectTopic(topicMap, tag, baseWeight + 2));
    extractTitleTopics(article.title).forEach(topic => collectTopic(topicMap, topic, baseWeight));
  });

  return Object.values(topicMap)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ id, name }) => ({ id, name }));
}

function collectTopic(topicMap, rawName, weight = 1) {
  const name = normalizeTopicName(rawName);

  if (!isUsefulTopic(name)) {
    return;
  }

  const id = createTopicId(name);

  if (!topicMap[id]) {
    topicMap[id] = {
      id,
      name,
      score: 0
    };
  }

  topicMap[id].score += weight;
}

function extractTitleTopics(title = '') {
  return String(title)
    .replace(/[^\w\u4e00-\u9fa5]+/g, ' ')
    .split(/\s+/)
    .map(normalizeTopicName)
    .filter(isUsefulTopic)
    .slice(0, 3);
}

function normalizeTopicName(value = '') {
  return String(value).trim().replace(/\s+/g, ' ');
}

function isUsefulTopic(name) {
  if (!name || name.length < 2 || name.length > 12) {
    return false;
  }

  return ![
    '全部',
    '推荐',
    '新闻',
    '资讯',
    '实时抓取',
    'RSS'
  ].includes(name);
}

function createTopicId(name) {
  return `${TOPIC_PREFIX}${createCategoryId(name)}`;
}

function getSubscriptionTopicName(topicId) {
  const match = getSubscriptionTopics(40).find(item => item.id === topicId);
  return match ? match.name : normalizeCategoryName(String(topicId || '').replace(TOPIC_PREFIX, ''));
}

function readLiveArticleCache() {
  const liveArticles = wx.getStorageSync(LIVE_NEWS_KEY) || [];
  const threeDaysAgo = Date.now() - 3 * 24 * 60 * 60 * 1000;

  return liveArticles.filter(item => new Date(item.publishedAt).getTime() >= threeDaysAgo);
}

function getLiveArticles() {
  return readLiveArticleCache()
    .map((item, index) => enrichArticle({
      ...item,
      sourceType: 'live'
    }, index));
}

function saveLiveArticles(liveArticles) {
  const seen = {};
  const merged = liveArticles
    .concat(getLiveArticles())
    .filter(item => {
      const key = item.originalUrl || item.id;
      if (seen[key]) {
        return false;
      }
      seen[key] = true;
      return true;
    })
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, 60);

  wx.setStorageSync(LIVE_NEWS_KEY, merged);
  return merged;
}

async function refreshLiveNews(options = {}) {
  if (!wx.cloud || !wx.cloud.callFunction) {
    return getLiveArticles();
  }

  const response = await wx.cloud.callFunction({
    name: 'fetchLatestNews',
    data: {
      limit: options.limit || 30,
      keyword: options.keyword || '',
      category: options.category || 'all'
    }
  });

  const result = response.result || {};
  const liveArticles = (result.articles || []).map(normalizeLiveArticle).filter(Boolean);
  saveLiveArticles(liveArticles);

  return {
    articles: liveArticles,
    updatedAt: result.updatedAt || new Date().toISOString(),
    message: result.dbMessage || ''
  };
}

function normalizeLiveArticle(item) {
  if (!item || !item.id || !item.title) {
    return null;
  }

  return {
    id: item.id,
    title: item.title,
    category: item.category || createCategoryId(item.source || 'live'),
    categoryName: item.categoryName || item.source || '实时新闻',
    source: item.source || '实时新闻',
    publishedAt: item.publishedAt || new Date().toISOString(),
    summary: item.summary || item.title,
    aiSummary: item.aiSummary || item.summary || item.title,
    aiAngle: item.aiAngle || '实时抓取新闻适合先看摘要，再打开原文核对完整信息。',
    cover: item.cover || '/images/default-goods-image.png',
    tags: item.tags || ['实时抓取'],
    content: item.content || [item.summary || item.title],
    originalUrl: item.originalUrl || '',
    heatScore: Number(item.heatScore || 260000),
    trend: item.trend || 'up',
    heatSource: item.heatSource || '互联网实时抓取',
    sourceType: 'live'
  };
}

function getHotRankArticles(limit = 20, categoryId = 'all') {
  return getArticles()
    .filter(item => categoryId === 'all' || item.category === categoryId)
    .sort((a, b) => b.heatScore - a.heatScore)
    .slice(0, limit)
    .map((item, index) => ({
      ...item,
      rank: index + 1,
      rankClass: index < 3 ? `rank-top-${index + 1}` : 'rank-normal',
      categoryName: getCategoryName(item.category),
      timeText: formatDateLabel(item.publishedAt)
    }));
}

function getFavorites() {
  return wx.getStorageSync(FAVORITES_KEY) || [];
}

function toggleFavorite(articleId) {
  const favorites = getFavorites();
  const index = favorites.indexOf(articleId);

  if (index > -1) {
    favorites.splice(index, 1);
  } else {
    favorites.unshift(articleId);
  }

  wx.setStorageSync(FAVORITES_KEY, favorites);
  return favorites;
}

function isFavorite(articleId) {
  return getFavorites().includes(articleId);
}

function getFavoriteArticles() {
  return getFavorites()
    .map(id => getArticleById(id))
    .filter(Boolean);
}

function getHistory() {
  return wx.getStorageSync(HISTORY_KEY) || [];
}

function addHistory(article) {
  const history = getHistory().filter(item => item.id !== article.id);
  history.unshift({
    id: article.id,
    title: article.title,
    source: article.source,
    category: article.category,
    viewedAt: new Date().toISOString()
  });

  wx.setStorageSync(HISTORY_KEY, history.slice(0, 30));
}

function clearHistory() {
  wx.removeStorageSync(HISTORY_KEY);
}

function getSubscribeProfile() {
  const savedProfile = wx.getStorageSync(SUBSCRIBE_KEY);
  const availableTopicIds = getSubscriptionTopics()
    .map(item => item.id);
  const defaultTopics = availableTopicIds.slice(0, 3);

  if (savedProfile) {
    const validTopics = (savedProfile.categories || [])
      .filter(id => availableTopicIds.includes(id));

    return {
      ...savedProfile,
      categories: validTopics.length > 0
        ? validTopics
        : defaultTopics
    };
  }

  return {
    userName: '',
    categories: defaultTopics,
    pushTime: '08:00',
    morningEnabled: true,
    breakingEnabled: false,
    note: ''
  };
}

function saveSubscribeProfile(profile) {
  const payload = {
    ...profile,
    updatedAt: new Date().toISOString()
  };
  wx.setStorageSync(SUBSCRIBE_KEY, payload);
  return payload;
}

function setActiveNewsCategory(categoryId) {
  wx.setStorageSync(NEWS_LIST_CATEGORY_KEY, categoryId);
}

function consumeActiveNewsCategory() {
  const categoryId = wx.getStorageSync(NEWS_LIST_CATEGORY_KEY) || 'all';
  wx.removeStorageSync(NEWS_LIST_CATEGORY_KEY);
  return categoryId;
}

function setActiveSearchKeyword(keyword) {
  wx.setStorageSync(NEWS_LIST_KEYWORD_KEY, keyword || '');
}

function consumeActiveSearchKeyword() {
  const keyword = wx.getStorageSync(NEWS_LIST_KEYWORD_KEY) || '';
  wx.removeStorageSync(NEWS_LIST_KEYWORD_KEY);
  return keyword;
}

function getRecommendedArticles(profile) {
  const defaultTopics = getSubscriptionTopics()
    .slice(0, 3)
    .map(item => item.id);
  const preferredTopics = profile && profile.categories && profile.categories.length > 0
    ? profile.categories
    : defaultTopics;

  const matchedArticles = getArticles()
    .filter(item => preferredTopics.some(topicId => articleMatchesTopic(item, topicId)))
    .slice(0, 4);

  return matchedArticles.length > 0 ? matchedArticles : getArticles().slice(0, 4);
}

function articleMatchesTopic(article, topicId) {
  if (!topicId) {
    return false;
  }

  if (!String(topicId).startsWith(TOPIC_PREFIX)) {
    return article.category === topicId;
  }

  const topicName = getSubscriptionTopicName(topicId).toLowerCase();
  const haystack = [
    article.title,
    article.source,
    article.categoryName,
    article.summary,
    (article.tags || []).join(' ')
  ].join(' ').toLowerCase();

  return haystack.includes(topicName);
}

function buildDailyDigest(profile) {
  const recommended = getRecommendedArticles(profile);
  const fallback = getArticles().slice(0, 3);
  const sourceList = recommended.length > 0 ? recommended : fallback;

  return {
    title: 'AI 每日晨报',
    subtitle: `${sourceList.length} 条重点资讯，帮你快速读懂今天的热点方向`,
    bullets: sourceList.slice(0, 3).map(item => item.aiSummary),
    focus: sourceList[0] || fallback[0]
  };
}

function getCustomArticles() {
  return wx.getStorageSync(CUSTOM_NEWS_KEY) || [];
}

function getRawArticlePool() {
  return articles
    .concat(readLiveArticleCache())
    .concat(getCustomArticles());
}

function getCustomArticleById(id) {
  return getCustomArticles().find(item => item.id === id) || null;
}

function saveCustomArticle(payload) {
  const current = getCustomArticles();
  const now = new Date().toISOString();
  const article = {
    id: payload.id || `custom-news-${Date.now()}`,
    title: payload.title,
    category: payload.category,
    categoryName: payload.categoryName || getCategoryName(payload.category),
    source: payload.source,
    publishedAt: payload.publishedAt || now,
    summary: payload.summary,
    aiSummary: payload.aiSummary || payload.summary,
    aiAngle: payload.aiAngle || '这条内容由用户维护，可作为每日新闻的补充信息来源。',
    cover: payload.cover || '/images/default-goods-image.png',
    tags: payload.tags || [],
    content: payload.content || [],
    originalUrl: payload.originalUrl || '',
    heatScore: payload.heatScore || 260000,
    trend: payload.trend || 'flat',
    heatSource: payload.heatSource || '本地自定义新闻',
    isCustom: true,
    updatedAt: now
  };

  const index = current.findIndex(item => item.id === article.id);
  if (index > -1) {
    current.splice(index, 1, article);
  } else {
    current.unshift(article);
  }

  wx.setStorageSync(CUSTOM_NEWS_KEY, current);
  return article;
}

function deleteCustomArticle(articleId) {
  const nextList = getCustomArticles().filter(item => item.id !== articleId);
  wx.setStorageSync(CUSTOM_NEWS_KEY, nextList);
  return nextList;
}

function formatDateLabel(isoString) {
  const date = new Date(isoString);
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  const hour = `${date.getHours()}`.padStart(2, '0');
  const minute = `${date.getMinutes()}`.padStart(2, '0');

  return `${month}-${day} ${hour}:${minute}`;
}

function createCategoryId(value) {
  return String(value || 'news')
    .trim()
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24) || 'news';
}

function normalizeCategoryName(categoryId) {
  return String(categoryId || '推荐')
    .replace(/^source-/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, char => char.toUpperCase());
}

module.exports = {
  getArticles,
  getCategories,
  getCategoryName,
  getArticleById,
  searchNews,
  getSearchHotKeywords,
  getSubscriptionTopics,
  getSubscriptionTopicName,
  getHotRankArticles,
  getLiveArticles,
  refreshLiveNews,
  formatHeatLabel,
  getFavorites,
  getFavoriteArticles,
  toggleFavorite,
  isFavorite,
  getHistory,
  addHistory,
  clearHistory,
  getSubscribeProfile,
  saveSubscribeProfile,
  setActiveNewsCategory,
  consumeActiveNewsCategory,
  setActiveSearchKeyword,
  consumeActiveSearchKeyword,
  getRecommendedArticles,
  buildDailyDigest,
  getCustomArticles,
  getCustomArticleById,
  saveCustomArticle,
  deleteCustomArticle,
  formatDateLabel
};

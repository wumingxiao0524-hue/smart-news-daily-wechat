const cloud = require('wx-server-sdk');
const crypto = require('crypto');
const http = require('http');
const https = require('https');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

// 云数据库集合名：用于缓存云函数抓取到的互联网新闻。
// 如果你希望换成自己的集合名，只需要修改这里，并在云开发控制台创建同名集合。
const COLLECTION_NAME = 'internet_news';

// 新闻源配置：开源版默认使用公开 RSS/Feed 源，避免直接爬取网页结构导致不稳定。
// name：新闻来源名称，会展示在前端列表和详情页。
// url：RSS/Feed 地址，建议选择公开、稳定、允许聚合读取的来源。
// cover：默认封面图路径，建议使用项目内已存在的小图，避免增加包体。
// weight：热度基础权重，数值越大越容易在热榜靠前。
const FEED_SOURCES = [
  {
    name: '36氪',
    url: 'https://36kr.com/feed',
    cover: '/images/default-goods-image.png',
    weight: 98000
  },
  {
    name: 'IT之家',
    url: 'https://www.ithome.com/rss/',
    cover: '/images/default-goods-image.png',
    weight: 86000
  }
];

exports.main = async (event = {}) => {
  // 前端可传入 limit / keyword / category，用于控制抓取数量和搜索过滤。
  const limit = Number(event.limit || 30);
  const keyword = String(event.keyword || '').trim().toLowerCase();
  const category = event.category || 'all';

  const fetchedGroups = await Promise.allSettled(
    FEED_SOURCES.map(source => fetchFeedSource(source))
  );

  let articles = fetchedGroups
    .filter(item => item.status === 'fulfilled')
    .flatMap(item => item.value)
    .filter(item => !keyword || buildSearchText(item).includes(keyword))
    .filter(item => category === 'all' || item.category === category)
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, limit);

  articles = articles.map((item, index) => ({
    ...item,
    heatScore: item.heatScore + Math.max(0, limit - index) * 1200
  }));

  const dbResult = await saveArticlesToDatabase(articles);

  return {
    ok: true,
    sourceCount: FEED_SOURCES.length,
    fetchedCount: articles.length,
    savedCount: dbResult.savedCount,
    dbMessage: dbResult.message,
    updatedAt: new Date().toISOString(),
    articles
  };
};

async function fetchFeedSource(source) {
  const xml = await requestText(source.url);
  const items = parseFeedItems(xml);

  return items
    .slice(0, 20)
    .map((item, index) => normalizeFeedItem(item, source, index))
    .filter(item => item.title && item.originalUrl);
}

function requestText(url, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    const req = client.get(url, {
      timeout: 9000,
      headers: {
        'User-Agent': 'Mozilla/5.0 WeChat MiniProgram SmartNewsDailyBot/1.0',
        'Accept': 'application/rss+xml, application/xml, text/xml, */*',
        'Accept-Encoding': 'identity'
      }
    }, res => {
      const statusCode = res.statusCode || 0;

      if ([301, 302, 307, 308].includes(statusCode) && res.headers.location && redirectCount < 3) {
        res.resume();
        const nextUrl = new URL(res.headers.location, url).toString();
        resolve(requestText(nextUrl, redirectCount + 1));
        return;
      }

      if (statusCode < 200 || statusCode >= 300) {
        res.resume();
        reject(new Error(`request failed: ${statusCode} ${url}`));
        return;
      }

      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    });

    req.on('timeout', () => {
      req.destroy(new Error(`request timeout: ${url}`));
    });
    req.on('error', reject);
  });
}

function parseFeedItems(xml) {
  const itemBlocks = xml.match(/<item[\s\S]*?<\/item>/gi) || xml.match(/<entry[\s\S]*?<\/entry>/gi) || [];

  return itemBlocks.map(block => ({
    title: getTagText(block, 'title'),
    link: getLink(block),
    description: getTagText(block, 'description') || getTagText(block, 'summary') || getTagText(block, 'content:encoded'),
    pubDate: getTagText(block, 'pubDate') || getTagText(block, 'published') || getTagText(block, 'updated'),
    author: getTagText(block, 'author')
  }));
}

function getTagText(block, tagName) {
  const escapedName = tagName.replace(':', '\\:');
  const match = block.match(new RegExp(`<${escapedName}[^>]*>([\\s\\S]*?)<\\/${escapedName}>`, 'i'));
  return match ? decodeXml(match[1]).trim() : '';
}

function getLink(block) {
  const textLink = getTagText(block, 'link');
  if (textLink) {
    return textLink;
  }

  const hrefMatch = block.match(/<link[^>]+href=["']([^"']+)["'][^>]*>/i);
  return hrefMatch ? decodeXml(hrefMatch[1]).trim() : '';
}

function normalizeFeedItem(item, source, index) {
  const title = stripHtml(item.title);
  const summary = createSummary(item.description, title);
  const publishedAt = normalizeDate(item.pubDate);
  const originalUrl = item.link;
  const id = `live-${hash(originalUrl || `${source.name}-${title}`).slice(0, 16)}`;
  const heatScore = createHeatScore(source.weight, publishedAt, index);
  const category = createCategoryId(source.name);

  return {
    id,
    title,
    category,
    categoryName: source.name,
    source: source.name,
    publishedAt,
    summary,
    aiSummary: `这是一条从 ${source.name} 实时抓取的最新新闻，系统已自动提取标题、来源和正文摘要。`,
    aiAngle: '实时新闻适合先看摘要判断价值，再进入原文核对完整信息。',
    cover: source.cover,
    tags: createTags(title, summary, source.name),
    content: [
      summary,
      `原文来源：${source.name}`,
      '提示：正式发布时请遵守新闻来源版权规则，并在详情页保留原文跳转。'
    ],
    originalUrl,
    heatScore,
    trend: index < 3 ? 'up' : 'flat',
    heatSource: `${source.name} RSS 实时抓取`,
    sourceType: 'live'
  };
}

async function saveArticlesToDatabase(articles) {
  if (!articles.length) {
    return { savedCount: 0, message: 'no articles' };
  }

  try {
    // 部分云开发环境支持 createCollection；若集合已存在或接口不可用，忽略错误继续写入。
    if (typeof db.createCollection === 'function') {
      await db.createCollection(COLLECTION_NAME).catch(() => {});
    }

    const collection = db.collection(COLLECTION_NAME);
    let savedCount = 0;

    for (const article of articles) {
      const query = await collection.where({
        originalUrl: article.originalUrl
      }).limit(1).get();

      if (query.data && query.data.length > 0) {
        await collection.doc(query.data[0]._id).update({
          data: {
            ...article,
            updateTime: db.serverDate()
          }
        });
      } else {
        await collection.add({
          data: {
            ...article,
            createTime: db.serverDate(),
            updateTime: db.serverDate()
          }
        });
      }

      savedCount += 1;
    }

    return { savedCount, message: 'saved to database' };
  } catch (err) {
    // 数据库未创建或权限未配置时，仍返回抓取结果，保证小程序端可直接刷新展示。
    return {
      savedCount: 0,
      message: `database skipped: ${err.message}`
    };
  }
}

function buildSearchText(article) {
  return [article.title, article.source, article.summary, article.tags.join(' ')].join(' ').toLowerCase();
}

function createSummary(description, fallback) {
  const text = stripHtml(description || fallback).replace(/\s+/g, ' ').trim();
  return text.length > 120 ? `${text.slice(0, 120)}...` : text;
}

function stripHtml(input = '') {
  return decodeXml(String(input)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ''));
}

function decodeXml(input = '') {
  return String(input)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function normalizeDate(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString();
  }
  return date.toISOString();
}

function createHeatScore(weight, publishedAt, index) {
  const ageHours = Math.max(0, (Date.now() - new Date(publishedAt).getTime()) / 36e5);
  const freshness = Math.max(0, 120000 - ageHours * 4200);
  return Math.round(weight + freshness - index * 3200);
}

function createTags(title, summary, sourceName) {
  const text = `${title} ${summary}`;
  const tags = ['实时抓取', sourceName];
  const candidates = text
    .replace(/[^\w\u4e00-\u9fa5]+/g, ' ')
    .split(/\s+/)
    .filter(word => word && word.length >= 2 && word.length <= 8)
    .slice(0, 4);

  return Array.from(new Set(tags.concat(candidates)));
}

function createCategoryId(value) {
  return String(value || 'news')
    .trim()
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24) || 'news';
}

function hash(value) {
  return crypto.createHash('md5').update(value).digest('hex');
}

const appConfig = require('../config/appConfig');
const {
  buildHomeDigestPrompt,
  buildArticleInsightPrompt
} = require('../config/aiPrompts');

const HOME_DIGEST_CACHE_KEY = 'daily_news_ai_digest_cache';

function canUseAi() {
  return !!(wx.cloud && wx.cloud.extend && wx.cloud.extend.AI);
}

async function generateHomeDigest(articles, profile) {
  const today = new Date().toISOString().slice(0, 10);
  const cache = wx.getStorageSync(HOME_DIGEST_CACHE_KEY);

  if (cache && cache.date === today && cache.data) {
    return {
      ...cache.data,
      fromCache: true
    };
  }

  if (!canUseAi()) {
    throw new Error('AI service unavailable');
  }

  // 首页晨报 prompt 由 config/aiPrompts.js 统一生成，便于开源使用者按需修改。
  const text = await streamTextWithFallback({
    prompt: buildHomeDigestPrompt(articles, profile)
  });

  const parsed = parseJson(text);
  const data = {
    title: parsed.title || 'AI 每日晨报',
    subtitle: parsed.subtitle || '为你整理今天最值得关注的新闻线索',
    bullets: normalizeBullets(parsed.bullets)
  };

  wx.setStorageSync(HOME_DIGEST_CACHE_KEY, {
    date: today,
    data,
    updatedAt: new Date().toISOString()
  });

  return {
    ...data,
    fromCache: false
  };
}

async function generateArticleInsight(article) {
  if (!canUseAi()) {
    throw new Error('AI service unavailable');
  }

  // 详情页 AI 解读 prompt 同样集中配置，避免业务逻辑里散落提示词。
  const text = await streamTextWithFallback({
    prompt: buildArticleInsightPrompt(article)
  });

  const parsed = parseJson(text);
  return {
    summary: parsed.summary || article.aiSummary,
    angle: parsed.angle || article.aiAngle
  };
}

async function streamTextWithFallback({ prompt }) {
  const candidates = buildModelCandidates();
  let lastError = null;

  for (const candidate of candidates) {
    try {
      // wx.cloud.extend.AI 是微信云开发内置 AI 能力，不需要在前端保存第三方 API Key。
      const modelClient = wx.cloud.extend.AI.createModel(candidate.provider);
      const res = await modelClient.streamText({
        data: {
          model: candidate.model,
          messages: [
            {
              role: 'user',
              content: prompt
            }
          ]
        }
      });

      let text = '';
      // 流式读取模型输出，保持页面端“逐步生成”的响应体验。
      for await (const chunk of res.textStream) {
        text += chunk;
      }

      if (text.trim()) {
        return text;
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('AI generation failed');
}

function buildModelCandidates() {
  const primary = appConfig.ai.primary;
  const fallbacks = appConfig.ai.fallbacks || [];
  const seen = {};

  return [primary].concat(fallbacks).filter(item => {
    const key = `${item.provider}:${item.model}`;
    if (!item.provider || !item.model || seen[key]) {
      return false;
    }

    seen[key] = true;
    return true;
  });
}

function parseJson(text) {
  const cleaned = String(text || '').trim();

  try {
    return JSON.parse(cleaned);
  } catch (err) {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) {
      return {};
    }

    try {
      return JSON.parse(match[0]);
    } catch (secondErr) {
      return {};
    }
  }
}

function normalizeBullets(bullets) {
  if (!Array.isArray(bullets) || bullets.length === 0) {
    return [
      '聚焦大模型应用与内容分发新趋势',
      '帮助你快速掌握今天最值得读的重点',
      '结合偏好频道给出更贴近兴趣的摘要'
    ];
  }

  return bullets.slice(0, 3).map(item => String(item).trim()).filter(Boolean);
}

module.exports = {
  generateHomeDigest,
  generateArticleInsight
};

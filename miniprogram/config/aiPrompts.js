/**
 * AI 提示词模板集中管理
 *
 * 为什么单独拆出来：
 * 1. 便于开源后让使用者快速理解 AI 做了什么。
 * 2. 修改提示词不需要进入业务逻辑文件，降低维护成本。
 * 3. 方便后续扩展更多模型、更多页面或多语言版本。
 */

/**
 * 生成首页“AI 每日晨报”的提示词。
 * @param {Array} articles 首页候选新闻列表
 * @param {Object} profile 用户订阅偏好
 * @returns {string} 发送给大模型的 prompt
 */
function buildHomeDigestPrompt(articles, profile) {
  const categoryText = (profile.categories || []).join(', ') || '当前新闻热点';
  const content = articles.slice(0, 5).map((item, index) => (
    `${index + 1}. ${item.title}\n摘要：${item.summary}\nAI观点：${item.aiAngle}`
  )).join('\n\n');

  return [
    '你是一个新闻晨报编辑。',
    `用户偏好频道：${categoryText}`,
    '请根据下面新闻生成一份适合小程序首页展示的晨报，要求：',
    '1. 生成一个简短标题，不超过10个字；',
    '2. 生成一句副标题，不超过28个字；',
    '3. 生成3条重点导读，每条不超过36个字；',
    '4. 只返回 JSON，格式为 {"title":"","subtitle":"","bullets":["","",""]}。',
    '',
    content
  ].join('\n');
}

/**
 * 生成新闻详情页“AI 解读”的提示词。
 * @param {Object} article 新闻详情对象
 * @returns {string} 发送给大模型的 prompt
 */
function buildArticleInsightPrompt(article) {
  return [
    '你是一个新闻解读助手。',
    '请针对下面这篇新闻，输出两段简短内容：',
    '1. 导读：帮助普通读者快速理解重点，不超过60字；',
    '2. 点评：说明这条新闻对产品设计或行业观察的启发，不超过70字；',
    '请只返回 JSON，格式为 {"summary":"","angle":""}。',
    '',
    `标题：${article.title}`,
    `分类：${article.category}`,
    `摘要：${article.summary}`,
    `原始AI观点：${article.aiAngle}`,
    `正文：${(article.content || []).join(' ')}`
  ].join('\n');
}

module.exports = {
  buildHomeDigestPrompt,
  buildArticleInsightPrompt
};

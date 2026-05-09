const {
  getArticleById,
  getCategoryName,
  formatDateLabel
} = require('../../utils/newsStore');

Page({
  data: {
    url: '',
    title: '新闻原文',
    article: null
  },

  onLoad(options) {
    const url = options && options.url ? decodeURIComponent(options.url) : '';
    const title = options && options.title ? decodeURIComponent(options.title) : '新闻原文';
    const articleId = options && options.id ? options.id : '';
    const article = articleId ? this.getOriginalArticle(articleId) : null;

    this.setData({
      url,
      title,
      article
    });

    wx.setNavigationBarTitle({
      title: '新闻原文'
    });
  },

  getOriginalArticle(articleId) {
    const article = getArticleById(articleId);

    if (!article) {
      return null;
    }

    return {
      ...article,
      categoryName: getCategoryName(article.category),
      timeText: formatDateLabel(article.publishedAt),
      paragraphs: this.buildParagraphs(article)
    };
  },

  buildParagraphs(article) {
    const content = Array.isArray(article.content) ? article.content.filter(Boolean) : [];

    if (content.length > 0) {
      return content;
    }

    return [
      article.summary,
      article.aiSummary,
      article.aiAngle
    ].filter(Boolean);
  }
});

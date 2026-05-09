const {
  getArticleById,
  getCategoryName,
  addHistory,
  toggleFavorite,
  isFavorite,
  formatDateLabel
} = require('../../utils/newsStore');
const { generateArticleInsight } = require('../../utils/aiNews');

Page({
  data: {
    article: null,
    isFavorite: false,
    isRefreshingInsight: false,
    refreshInsightLabel: '刷新解读'
  },

  onLoad(options) {
    if (!options || !options.id) {
      return;
    }

    this.loadArticle(options.id);
  },

  loadArticle(articleId) {
    const article = getArticleById(articleId);

    if (!article) {
      wx.showToast({
        title: '内容不存在',
        icon: 'none'
      });
      return;
    }

    addHistory(article);

    this.setData({
      article: {
        ...article,
        categoryName: getCategoryName(article.category),
        timeText: formatDateLabel(article.publishedAt)
      },
      isFavorite: isFavorite(article.id),
      refreshInsightLabel: '刷新解读'
    });
  },

  async onRefreshInsight() {
    const article = this.data.article;

    if (!article || this.data.isRefreshingInsight) {
      return;
    }

    this.setData({
      isRefreshingInsight: true,
      refreshInsightLabel: '生成中...'
    });

    try {
      const nextInsight = await generateArticleInsight(article);
      this.setData({
        article: {
          ...article,
          aiSummary: nextInsight.summary,
          aiAngle: nextInsight.angle
        },
        refreshInsightLabel: '刷新解读'
      });

      wx.showToast({
        title: 'AI 解读已更新',
        icon: 'success'
      });
    } catch (err) {
      console.error('refresh insight failed:', err);
      this.setData({
        refreshInsightLabel: '刷新解读'
      });
      wx.showToast({
        title: 'AI 暂不可用',
        icon: 'none'
      });
    } finally {
      this.setData({
        isRefreshingInsight: false
      });
    }
  },

  onToggleFavorite() {
    const article = this.data.article;

    if (!article) {
      return;
    }

    toggleFavorite(article.id);

    const nextFavorite = isFavorite(article.id);
    this.setData({
      isFavorite: nextFavorite
    });

    wx.showToast({
      title: nextFavorite ? '已收藏' : '已取消',
      icon: 'none'
    });
  },

  onOpenOriginal() {
    const article = this.data.article;

    if (!article) {
      wx.showToast({
        title: '内容不存在',
        icon: 'none'
      });
      return;
    }

    // 本地模拟新闻早期只配置了平台首页，不能当作“新闻原文详情页”打开。
    // 遇到这种情况就进入小程序内的原文详情页，展示当前新闻完整内容。
    if (!this.isSpecificOriginalUrl(article.originalUrl)) {
      wx.navigateTo({
        url: `/pages/original/original?id=${article.id}&title=${encodeURIComponent(article.title)}`
      });
      return;
    }

    wx.navigateTo({
      url: `/pages/original/original?url=${encodeURIComponent(article.originalUrl)}&title=${encodeURIComponent(article.title)}`
    });
  },

  isSpecificOriginalUrl(url = '') {
    if (!url) {
      return false;
    }

    const cleanUrl = String(url).trim();
    const match = cleanUrl.match(/^https?:\/\/[^/]+(\/[^?#]*)?(\?[^#]*)?/i);

    if (!match) {
      return false;
    }

    const pathname = String(match[1] || '').replace(/\/+$/, '');
    const query = String(match[2] || '');

    // 只有域名首页、频道首页不算具体新闻原文；带较明确路径或详情参数才打开网页。
    return pathname.length >= 8 || /[?&](id|article|newsid|docid|itemid)=/i.test(query);
  }
});

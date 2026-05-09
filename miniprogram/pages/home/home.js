const {
  getArticles,
  getSubscribeProfile,
  getRecommendedArticles,
  buildDailyDigest,
  formatDateLabel,
  getCategoryName,
  refreshLiveNews
} = require('../../utils/newsStore');
const { generateHomeDigest } = require('../../utils/aiNews');
const { createTabSwipeHandlers } = require('../../utils/tabSwipe');

Page({
  ...createTabSwipeHandlers('pages/home/home'),

  data: {
    digest: {
      title: '',
      subtitle: '',
      bullets: []
    },
    latestArticles: [],
    tabSwipeClass: '',
    isGeneratingDigest: false,
    isRefreshingLiveNews: false
  },

  onShow() {
    this.applyTabSwipeInAnimation();
    this.loadHomeData();
  },

  async loadHomeData() {
    const profile = getSubscribeProfile();

    this.setData({
      digest: buildDailyDigest(profile),
      latestArticles: this.getLatestArticles(profile)
    });

    await this.refreshHome(false);
  },

  async onPullDownRefresh() {
    await this.refreshHome(true);
    wx.stopPullDownRefresh();
  },

  getLatestArticles(profile) {
    const preferredArticles = getRecommendedArticles(profile);
    const source = preferredArticles.length > 0 ? preferredArticles : getArticles();

    return source.slice(0, 3).map(item => this.mapArticle(item));
  },

  mapArticle(article) {
    return {
      ...article,
      categoryName: getCategoryName(article.category),
      timeText: formatDateLabel(article.publishedAt)
    };
  },

  async refreshHome(showToast = true) {
    if (this.data.isRefreshingLiveNews || this.data.isGeneratingDigest) {
      return;
    }

    this.setData({
      isRefreshingLiveNews: true,
      isGeneratingDigest: true
    });

    try {
      await refreshLiveNews({ limit: 30 });

      const profile = getSubscribeProfile();
      const recommended = getRecommendedArticles(profile);
      const aiDigest = await generateHomeDigest(recommended, profile);

      this.setData({
        digest: aiDigest,
        latestArticles: this.getLatestArticles(profile)
      });

      if (showToast) {
        wx.showToast({
          title: '首页已更新',
          icon: 'success'
        });
      }
    } catch (err) {
      console.error('refresh home failed:', err);
    } finally {
      this.setData({
        isRefreshingLiveNews: false,
        isGeneratingDigest: false
      });
    }
  },

  onOpenDetail(e) {
    const articleId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/newsDetail/newsDetail?id=${articleId}`
    });
  }
});

const {
  getCategories,
  getHotRankArticles,
  getCategoryName,
  refreshLiveNews
} = require('../../utils/newsStore');
const { createTabSwipeHandlers } = require('../../utils/tabSwipe');

Page({
  ...createTabSwipeHandlers('pages/hotRank/hotRank'),

  data: {
    activeCategory: 'all',
    categories: [],
    rankArticles: [],
    topArticle: null,
    updateText: '',
    isRefreshingLiveNews: false,
    tabSwipeClass: ''
  },

  onLoad(options) {
    const activeCategory = options && options.category ? options.category : 'all';
    this.setData({
      activeCategory,
      categories: this.buildCategories(activeCategory)
    });
  },

  async onShow() {
    this.applyTabSwipeInAnimation();
    this.loadRank();
    await this.refreshLatestNews(false);
  },

  async onPullDownRefresh() {
    await this.refreshLatestNews(true);
    wx.stopPullDownRefresh();
  },

  buildCategories(activeCategory) {
    return getCategories().map(item => ({
      ...item,
      activeClass: item.id === activeCategory ? 'chip-active' : ''
    }));
  },

  loadRank() {
    const rankArticles = getHotRankArticles(20, this.data.activeCategory);

    this.setData({
      rankArticles,
      topArticle: rankArticles[0] || null,
      updateText: this.getUpdateText()
    });
  },

  getUpdateText() {
    const now = new Date();
    const hour = `${now.getHours()}`.padStart(2, '0');
    const minute = `${now.getMinutes()}`.padStart(2, '0');
    const categoryName = getCategoryName(this.data.activeCategory);
    return `${categoryName}热榜 · ${hour}:${minute} 更新`;
  },

  onSelectCategory(e) {
    const activeCategory = e.currentTarget.dataset.category;

    this.setData({
      activeCategory,
      categories: this.buildCategories(activeCategory)
    });
    this.loadRank();
  },

  async refreshLatestNews(showToast = true) {
    if (this.data.isRefreshingLiveNews) {
      return;
    }

    this.setData({
      isRefreshingLiveNews: true
    });

    try {
      const result = await refreshLiveNews({
        limit: 30,
        category: this.data.activeCategory
      });

      this.loadRank();

      if (showToast) {
        wx.showToast({
          title: `更新 ${result.articles.length} 条`,
          icon: 'success'
        });
      }
    } catch (err) {
      console.error('refresh hot rank failed:', err);

    } finally {
      this.setData({
        isRefreshingLiveNews: false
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

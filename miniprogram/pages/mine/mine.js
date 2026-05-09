const {
  getFavoriteArticles,
  getHistory,
  clearHistory,
  getSubscribeProfile,
  getSubscriptionTopicName,
  formatDateLabel
} = require('../../utils/newsStore');
const { createTabSwipeHandlers } = require('../../utils/tabSwipe');

Page({
  ...createTabSwipeHandlers('pages/mine/mine'),

  data: {
    subscribeText: '',
    favoriteArticles: [],
    history: [],
    tabSwipeClass: ''
  },

  onShow() {
    this.applyTabSwipeInAnimation();
    this.loadMineData();
  },

  loadMineData() {
    const profile = getSubscribeProfile();
    const favorites = getFavoriteArticles()
      .slice(0, 3)
      .map(item => ({
        ...item,
        timeText: formatDateLabel(item.publishedAt)
      }));
    const history = getHistory()
      .slice(0, 5)
      .map(item => ({
        ...item,
        viewedAtText: formatDateLabel(item.viewedAt)
      }));

    this.setData({
      subscribeText: this.buildSubscribeText(profile),
      favoriteArticles: favorites,
      history
    });
  },

  buildSubscribeText(profile) {
    if (!profile.morningEnabled) {
      return '每日晨报已关闭';
    }

    const categoryNames = (profile.categories || [])
      .map(id => getSubscriptionTopicName(id))
      .filter(Boolean)
      .slice(0, 3)
      .join('、');

    return `${profile.pushTime || '08:00'} · ${categoryNames || '自动主题'}`;
  },

  onOpenDetail(e) {
    const articleId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/newsDetail/newsDetail?id=${articleId}`
    });
  },

  onClearHistory() {
    if (this.data.history.length === 0) {
      return;
    }

    clearHistory();
    this.loadMineData();
    wx.showToast({
      title: '已清空',
      icon: 'success'
    });
  }
});

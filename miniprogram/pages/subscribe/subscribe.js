const {
  getSubscriptionTopics,
  getSubscribeProfile,
  saveSubscribeProfile,
  formatDateLabel
} = require('../../utils/newsStore');
const { createTabSwipeHandlers } = require('../../utils/tabSwipe');

Page({
  ...createTabSwipeHandlers('pages/subscribe/subscribe'),

  data: {
    categories: [],
    form: {
      categories: [],
      pushTime: '08:00',
      morningEnabled: true
    },
    savedAtText: '',
    tabSwipeClass: ''
  },

  onShow() {
    this.applyTabSwipeInAnimation();
    const profile = getSubscribeProfile();
    const availableCategories = this.getAvailableCategories();
    const selectedCategories = this.resolveSelectedCategories(profile.categories, availableCategories);

    this.setData({
      categories: this.buildCategories(availableCategories, selectedCategories),
      form: {
        categories: selectedCategories,
        pushTime: profile.pushTime || '08:00',
        morningEnabled: profile.morningEnabled !== false
      },
      savedAtText: profile.updatedAt ? formatDateLabel(profile.updatedAt) : ''
    });
  },

  getAvailableCategories() {
    return getSubscriptionTopics();
  },

  resolveSelectedCategories(savedCategories, availableCategories) {
    const availableIds = availableCategories.map(item => item.id);
    const selectedCategories = (savedCategories || []).filter(id => availableIds.includes(id));

    if (selectedCategories.length > 0) {
      return selectedCategories;
    }

    return availableCategories.slice(0, 2).map(item => item.id);
  },

  onMorningSwitch(e) {
    this.setData({
      'form.morningEnabled': e.detail.value
    });
  },

  onTimeChange(e) {
    this.setData({
      'form.pushTime': e.detail.value
    });
  },

  onCategoryChange(e) {
    const nextCategories = e.detail.value || [];

    this.setData({
      'form.categories': nextCategories,
      categories: this.buildCategories(this.getAvailableCategories(), nextCategories)
    });
  },

  onSubmit() {
    const form = this.data.form;

    if (form.categories.length === 0) {
      wx.showToast({
        title: '至少选择一个频道',
        icon: 'none'
      });
      return;
    }

    const savedProfile = saveSubscribeProfile({
      userName: '',
      categories: form.categories,
      pushTime: form.pushTime,
      morningEnabled: form.morningEnabled,
      breakingEnabled: false,
      note: ''
    });

    this.setData({
      savedAtText: formatDateLabel(savedProfile.updatedAt)
    });

    wx.showToast({
      title: '订阅已保存',
      icon: 'success'
    });
  },

  buildCategories(availableCategories, selectedCategories) {
    return availableCategories.map(item => ({
      ...item,
      checked: selectedCategories.includes(item.id)
    }));
  }
});

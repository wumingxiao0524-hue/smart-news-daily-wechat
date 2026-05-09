const {
  getCategories,
  getCategoryName,
  formatDateLabel,
  consumeActiveNewsCategory,
  consumeActiveSearchKeyword,
  searchNews,
  refreshLiveNews,
  getSubscriptionTopics
} = require('../../utils/newsStore');
const { createTabSwipeHandlers } = require('../../utils/tabSwipe');

Page({
  ...createTabSwipeHandlers('pages/newsList/newsList'),

  data: {
    keyword: '',
    activeCategory: 'all',
    categories: [],
    filteredArticles: [],
    isSearching: false,
    isRefreshingLiveNews: false,
    searchDisabled: true,
    searchPlaceholder: '新闻、来源或主题',
    searchButtonText: '搜索',
    tabSwipeClass: ''
  },

  onLoad() {
    this.refreshCategories('all');
    this.refreshSearchPlaceholder();
  },

  onShow() {
    this.applyTabSwipeInAnimation();
    const categoryId = consumeActiveNewsCategory();
    const keyword = consumeActiveSearchKeyword();
    const nextCategory = categoryId || this.data.activeCategory || 'all';

    this.setData({
      activeCategory: nextCategory
    });
    this.refreshCategories(nextCategory);
    this.refreshSearchPlaceholder();

    if (keyword) {
      this.setData({
        keyword,
        searchDisabled: false
      });
    }

    this.applyFilters();
  },

  async onPullDownRefresh() {
    await this.refreshLatestNews();
    wx.stopPullDownRefresh();
  },

  refreshCategories(activeCategory) {
    this.setData({
      categories: this.buildCategories(activeCategory)
    });
  },

  refreshSearchPlaceholder() {
    // 搜索提示从当前新闻内容中提取，避免写死“AI/财经/校园”等固定模板。
    const articleTopic = this.pickArticleTopic();

    if (articleTopic) {
      this.setData({
        searchPlaceholder: `试试：${articleTopic}`
      });
      return;
    }

    const topics = getSubscriptionTopics(12);
    const topic = topics.find(item => item && item.name);

    this.setData({
      searchPlaceholder: topic ? `试试：${topic.name}` : '新闻、来源或主题'
    });
  },

  pickArticleTopic() {
    const articles = searchNews('', this.data.activeCategory || 'all');
    // 优先取实时抓取新闻，其次取当前列表第一条，保证提示跟当前内容走。
    const article = articles.find(item => item.sourceType === 'live') || articles[0];

    if (!article) {
      return '';
    }

    const candidates = [];
    (article.tags || []).forEach(tag => candidates.push(tag));
    [article.title, article.summary].forEach(text => {
      String(text || '')
        .replace(/[^\w\u4e00-\u9fa5]+/g, ' ')
        .split(/\s+/)
        .forEach(word => candidates.push(word));
    });

    return candidates
      .map(item => String(item || '').trim().replace(/\s+/g, ' '))
      .find(item => this.isUsefulSearchTopic(item)) || '';
  },

  isUsefulSearchTopic(topic) {
    if (!topic || topic.length < 2 || topic.length > 12) {
      return false;
    }

    return ![
      '全部',
      '推荐',
      '新闻',
      '资讯',
      '实时抓取',
      '最新',
      '今日',
      'AI'
    ].includes(topic);
  },

  buildCategories(activeCategory) {
    return getCategories().map(item => ({
      ...item,
      activeClass: item.id === activeCategory ? 'chip-active' : ''
    }));
  },

  onKeywordInput(e) {
    const keyword = e.detail.value || '';

    this.setData({
      keyword,
      searchDisabled: keyword.trim().length === 0
    });

    this.applyFilters(keyword);
  },

  async onSubmitSearch() {
    if (this.data.isSearching) {
      return;
    }

    const keyword = this.data.keyword.trim();

    if (!keyword) {
      this.applyFilters('');
      return;
    }

    this.setData({
      isSearching: true,
      searchButtonText: '搜索中'
    });

    await new Promise(resolve => setTimeout(resolve, 120));
    this.applyFilters(keyword);

    this.setData({
      isSearching: false,
      searchButtonText: '搜索'
    });
  },

  onSelectCategory(e) {
    const activeCategory = e.currentTarget.dataset.category;

    this.setData({ activeCategory });
    this.refreshCategories(activeCategory);
    this.refreshSearchPlaceholder();
    this.applyFilters();
  },

  onResetFilters() {
    this.setData({
      keyword: '',
      activeCategory: 'all',
      searchDisabled: true
    });
    this.refreshCategories('all');
    this.refreshSearchPlaceholder();
    this.applyFilters();
  },

  async refreshLatestNews() {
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

      this.refreshCategories(this.data.activeCategory);
      this.refreshSearchPlaceholder();
      this.applyFilters();

      wx.showToast({
        title: '已刷新',
        icon: 'success'
      });
    } catch (err) {
      console.error('refresh latest news failed:', err);
    } finally {
      this.setData({
        isRefreshingLiveNews: false
      });
    }
  },

  applyFilters(keywordValue) {
    const keyword = typeof keywordValue === 'string'
      ? keywordValue.trim()
      : this.data.keyword.trim();
    const activeCategory = this.data.activeCategory;
    // 输入搜索内容时做全局搜索；没有搜索内容时才按当前分类筛选。
    const searchCategory = keyword ? 'all' : activeCategory;
    const filteredArticles = searchNews(keyword, searchCategory)
      .map(item => this.mapArticle(item));

    this.setData({
      filteredArticles
    });
  },

  mapArticle(article) {
    return {
      ...article,
      categoryName: getCategoryName(article.category),
      timeText: formatDateLabel(article.publishedAt)
    };
  },

  onOpenDetail(e) {
    const articleId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/newsDetail/newsDetail?id=${articleId}`
    });
  }
});

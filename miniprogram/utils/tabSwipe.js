const TAB_PAGES = [
  'pages/home/home',
  'pages/newsList/newsList',
  'pages/hotRank/hotRank',
  'pages/subscribe/subscribe',
  'pages/mine/mine'
];

const MIN_HORIZONTAL_DISTANCE = 90;
const MAX_VERTICAL_DISTANCE = 70;
const TAB_SWIPE_KEY = 'daily_news_tab_swipe_direction';
const OUT_ANIMATION_DURATION = 180;
const IN_ANIMATION_DURATION = 260;

function createTabSwipeHandlers(currentPath) {
  return {
    applyTabSwipeInAnimation() {
      const direction = getStoredSwipeDirection();

      if (!direction) {
        if (this.data && this.data.tabSwipeClass) {
          this.setData({ tabSwipeClass: '' });
        }
        return;
      }

      this.setData({
        tabSwipeClass: direction > 0 ? 'tab-swipe-in-from-right' : 'tab-swipe-in-from-left'
      });

      setTimeout(() => {
        this.setData({ tabSwipeClass: '' });
      }, IN_ANIMATION_DURATION);
    },

    onTabSwipeStart(e) {
      if (shouldIgnoreSwipe(e)) {
        this.tabSwipeStartPoint = null;
        return;
      }

      const touch = e.touches && e.touches[0];
      if (!touch) {
        this.tabSwipeStartPoint = null;
        return;
      }

      this.tabSwipeStartPoint = {
        x: touch.clientX,
        y: touch.clientY,
        time: Date.now()
      };
    },

    onTabSwipeEnd(e) {
      if (this.isTabSwitching) {
        return;
      }

      const startPoint = this.tabSwipeStartPoint;
      const touch = e.changedTouches && e.changedTouches[0];
      this.tabSwipeStartPoint = null;

      if (!startPoint || !touch || shouldIgnoreSwipe(e)) {
        return;
      }

      const deltaX = touch.clientX - startPoint.x;
      const deltaY = touch.clientY - startPoint.y;
      const elapsed = Date.now() - startPoint.time;

      if (elapsed > 900 || Math.abs(deltaX) < MIN_HORIZONTAL_DISTANCE || Math.abs(deltaY) > MAX_VERTICAL_DISTANCE) {
        return;
      }

      this.isTabSwitching = true;
      const direction = deltaX < 0 ? 1 : -1;
      const nextPath = getNextTabPath(currentPath, direction);

      if (!nextPath) {
        this.isTabSwitching = false;
        return;
      }

      setStoredSwipeDirection(direction);
      this.setData({
        tabSwipeClass: direction > 0 ? 'tab-swipe-out-left' : 'tab-swipe-out-right'
      });

      setTimeout(() => {
        wx.switchTab({
          url: `/${nextPath}`
        });
      }, OUT_ANIMATION_DURATION);

      setTimeout(() => {
        this.isTabSwitching = false;
      }, 360);
    }
  };
}

function shouldIgnoreSwipe(e) {
  const dataset = (e && e.target && e.target.dataset) || {};
  return dataset.swipeIgnore === true || dataset.swipeIgnore === 'true';
}

function getNextTabPath(currentPath, direction) {
  const currentIndex = TAB_PAGES.indexOf(currentPath);
  if (currentIndex < 0) {
    return '';
  }

  const nextIndex = currentIndex + direction;
  if (nextIndex < 0 || nextIndex >= TAB_PAGES.length) {
    return '';
  }

  return TAB_PAGES[nextIndex];
}

function setStoredSwipeDirection(direction) {
  try {
    wx.setStorageSync(TAB_SWIPE_KEY, direction);
  } catch (err) {}
}

function getStoredSwipeDirection() {
  try {
    const direction = Number(wx.getStorageSync(TAB_SWIPE_KEY) || 0);
    wx.removeStorageSync(TAB_SWIPE_KEY);
    return direction;
  } catch (err) {
    return 0;
  }
}

module.exports = {
  TAB_PAGES,
  createTabSwipeHandlers
};

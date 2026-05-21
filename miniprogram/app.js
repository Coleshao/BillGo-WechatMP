// app.js
App({
  globalData: {
    env: 'cloud1-d4g174hm771ef5152',
    userInfo: null,
  },

  onLaunch: function () {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
      return;
    }

    // 初始化云开发
    wx.cloud.init({
      env: this.globalData.env,
      traceUser: true,
    });

    // 从本地缓存恢复用户信息
    const cached = wx.getStorageSync('userInfo');
    if (cached) {
      this.globalData.userInfo = cached;
    }

    console.log('云开发初始化完成，环境ID:', this.globalData.env);
  },

  /** 是否已登录 */
  isLoggedIn() {
    return !!this.globalData.userInfo;
  },

  /** 保存用户信息（内存 + 本地缓存） */
  setUserInfo(info) {
    this.globalData.userInfo = info;
    wx.setStorageSync('userInfo', info);
  },

  /** 清除用户信息 */
  clearUserInfo() {
    this.globalData.userInfo = null;
    wx.removeStorageSync('userInfo');
  },

  /** 获取用户信息 */
  getUserInfo() {
    return this.globalData.userInfo;
  },
});
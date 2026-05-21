// pages/mine/mine.js
const { callFunction } = require('../../utils/request');

Page({
  data: {
    showAuthSheet: false,
    userInfo: null,

    // 授权表单
    avatarUrl: '',
    nickname: '',
    canSubmit: false,

    // 统计
    totalDays: 0,
    totalCount: 0,

    // 云存储 fileID 列表（用于临时路径换永久路径）
    pendingAvatarFileId: '',
  },

  onLoad() {
    this.checkAuth();
  },

  onShow() {
    this.checkAuth();
    if (this.data.userInfo) {
      this.loadStats();
    }
  },

  checkAuth() {
    const app = getApp();
    const userInfo = app.getUserInfo();

    if (userInfo) {
      this.setData({ userInfo, showAuthSheet: false });
      this.loadStats();
    } else {
      this.setData({
        showAuthSheet: true,
        avatarUrl: '',
        nickname: '',
        canSubmit: false,
        pendingAvatarFileId: '',
      });
    }
  },

  async loadStats() {
    try {
      const res = await callFunction('billService', {
        action: 'list',
        pageSize: 1000,
        pageNum: 1,
      });

      if (res.success) {
        const records = res.data.list;
        const totalCount = res.data.total;
        const days = new Set();
        for (const r of records) {
          if (r.date) {
            days.add(new Date(r.date).toDateString());
          }
        }
        this.setData({
          totalDays: days.size,
          totalCount,
        });
      }
    } catch (err) {
      console.error('加载统计失败:', err);
    }
  },

  // === 头像选择 ===
  onChooseAvatar(e) {
    const { avatarUrl } = e.detail;
    this.setData({ avatarUrl, pendingAvatarFileId: avatarUrl });
    this.checkCanSubmit();
  },

  // === 昵称输入（微信 nickname input 自动填入） ===
  onNicknameBlur(e) {
    this.setData({ nickname: e.detail.value });
    this.checkCanSubmit();
  },

  onNicknameInput(e) {
    this.setData({ nickname: e.detail.value });
    this.checkCanSubmit();
  },

  checkCanSubmit() {
    const canSubmit = !!this.data.avatarUrl && !!this.data.nickname.trim();
    this.setData({ canSubmit });
  },

  // === 确认授权 ===
  async confirmAuth() {
    if (!this.data.canSubmit) return;

    wx.showLoading({ title: '授权中...' });

    try {
      // 如果有临时头像路径，先上传到云存储
      let avatarUrl = this.data.avatarUrl;
      if (avatarUrl && !avatarUrl.startsWith('cloud://')) {
        const cloudPath = `avatars/${Date.now()}-${Math.random().toString(36).slice(2)}.png`;
        const uploadRes = await wx.cloud.uploadFile({
          cloudPath,
          filePath: avatarUrl,
        });
        avatarUrl = uploadRes.fileID;
      }

      console.log('[授权] avatarUrl:', avatarUrl, 'nickname:', this.data.nickname);

      // 保存用户资料
      const res = await callFunction('userService', {
        action: 'saveProfile',
        nickname: this.data.nickname.trim(),
        avatarUrl,
      });

      console.log('[授权] 云函数返回:', res);

      if (!res.success) {
        wx.showToast({ title: res.error, icon: 'none' });
        return;
      }

      const userInfo = {
        nickname: this.data.nickname.trim(),
        avatarUrl,
      };

      // 持久化
      getApp().setUserInfo(userInfo);

      this.setData({
        userInfo,
        showAuthSheet: false,
      });

      wx.showToast({ title: '授权成功', icon: 'success' });
      this.loadStats();
    } catch (err) {
      wx.showToast({ title: `[授权失败] ${err.message || '未知错误'}`, icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  // === 退出登录 ===
  async logout() {
    const confirm = await wx.showModal({
      title: '退出登录',
      content: '退出后数据不会丢失，重新授权即可恢复。确定退出？',
    });

    if (!confirm.confirm) return;

    getApp().clearUserInfo();
    this.setData({
      userInfo: null,
      avatarUrl: '',
      nickname: '',
      canSubmit: false,
      pendingAvatarFileId: '',
      totalDays: 0,
      totalCount: 0,
      showAuthSheet: true,
    });

    wx.showToast({ title: '已退出', icon: 'success' });
  },

  // === 分类管理 ===
  goCategoryManage(e) {
    const type = e.currentTarget.dataset.type || 'expense';
    wx.navigateTo({ url: `/pages/category/category?type=${type}` });
  },

  // === 阻止弹层背景滑动穿透 ===
  preventTouchMove() {},
});
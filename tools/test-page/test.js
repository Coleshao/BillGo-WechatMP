// miniprogram/pages/test/test.js
const { callFunction } = require('../../utils/request');

Page({
  data: {
    loading: false,
    testCount: 50,
    clearExisting: false,
    result: '',
  },

  onLoad() {
    // 获取当前数据量
    this.checkDataCount();
  },

  async checkDataCount() {
    try {
      const res = await callFunction('billService', {
        action: 'list',
        pageSize: 1,
        pageNum: 1,
      });

      if (res.success) {
        const total = res.data.total || 0;
        this.setData({ result: `当前数据库中有 ${total} 条账单记录` });
      }
    } catch (err) {
      console.error('查询数据量失败:', err);
    }
  },

  onCountChange(e) {
    this.setData({ testCount: parseInt(e.detail.value) || 50 });
  },

  onSwitchChange(e) {
    this.setData({ clearExisting: e.detail.value });
  },

  async generateTestData() {
    if (this.data.loading) return;

    this.setData({ loading: true, result: '正在生成测试数据...' });

    try {
      const res = await callFunction('testData', {
        count: this.data.testCount,
        clear: this.data.clearExisting,
      });

      if (res.success) {
        this.setData({
          result: `✅ ${res.data.message}\n` +
            `生成范围：最近6个月\n` +
            `包含支出和收入记录\n` +
            `已随机分配各类目和日期`,
        });
      } else {
        this.setData({ result: `❌ 生成失败：${res.error}` });
      }
    } catch (err) {
      this.setData({ result: `❌ 调用失败：${err.message}` });
    } finally {
      this.setData({ loading: false });
      this.checkDataCount();
    }
  },

  async clearAllData() {
    const confirm = await wx.showModal({
      title: '确认清空',
      content: '将删除所有账单记录，此操作不可恢复',
    });

    if (!confirm.confirm) return;

    this.setData({ loading: true, result: '正在清空数据...' });

    try {
      const res = await callFunction('testData', {
        count: 0,
        clear: true,
      });

      if (res.success) {
        this.setData({ result: '✅ 数据已清空' });
      }
    } catch (err) {
      this.setData({ result: `❌ 清空失败：${err.message}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  async initCategories() {
    this.setData({ loading: true, result: '正在初始化类目...' });

    try {
      const res = await callFunction('initDB');

      if (res.success) {
        this.setData({ result: `✅ ${res.data.message}` });
      } else {
        this.setData({ result: `❌ 初始化失败：${res.error}` });
      }
    } catch (err) {
      this.setData({ result: `❌ 调用失败：${err.message}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  // 跳转到各个页面
  goHome() {
    wx.switchTab({ url: '/pages/index/index' });
  },

  goRecord() {
    wx.navigateTo({ url: '/pages/record/record' });
  },

  goCategory() {
    wx.navigateTo({ url: '/pages/category/category' });
  },

  goStatistics() {
    wx.switchTab({ url: '/pages/statistics/statistics' });
  },
});
// pages/index/index.js
const { callFunction } = require('../../utils/request');
const { formatMoney, formatDate } = require('../../utils/format');

Page({
  data: {
    loading: false,
    error: '',
    initialized: false,

    // 本月收支
    monthIncome: '0.00',
    monthExpense: '0.00',
    monthBalance: '0.00',
    monthRecordCount: 0,

    // 资产概览（累计）
    totalIncome: '0.00',
    totalExpense: '0.00',
    totalBalance: '0.00',

    // 最近记录（最近5条）
    recentRecords: [],
  },

  onLoad() {
    // 登录守卫
    if (!getApp().isLoggedIn()) {
      wx.switchTab({ url: '/pages/mine/mine' });
      return;
    }
    this.initAndLoad();
  },

  onShow() {
    // 登录守卫
    if (!getApp().isLoggedIn()) {
      wx.switchTab({ url: '/pages/mine/mine' });
      return;
    }

    // 从记账页返回时刷新数据
    if (this.data._hasLoaded) {
      this.loadData();
    }
  },

  async initAndLoad() {
    this.setData({ loading: true, error: '' });

    try {
      // 1. 初始化预设类目（幂等）
      await callFunction('initDB', {});

      // 2. 加载本月统计数据
      await this.loadData();

      this.setData({ initialized: true, _hasLoaded: true });
    } catch (err) {
      this.setData({ error: `[初始化失败] ${err.message || '未知错误'}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  async loadData() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;

    try {
      // 查询本月收支汇总
      const monthRes = await callFunction('statsService', {
        action: 'monthlySummary',
        year,
        month,
      });

      if (!monthRes.success) {
        this.setData({ error: monthRes.error });
        return;
      }

      const monthData = monthRes.data[0] || {
        income: '0.00',
        expense: '0.00',
        balance: '0.00',
        incomeCount: 0,
        expenseCount: 0,
      };

      // 查询最近5条记录
      const recentRes = await callFunction('billService', {
        action: 'list',
        pageSize: 5,
        pageNum: 1,
      });

      let recentRecords = recentRes.success ? recentRes.data.list : [];

      // 为最近记录补全类目信息（图标、名称）
      if (recentRecords.length > 0) {
        const catRes = await callFunction('categoryService', {
          action: 'list',
        });
        if (catRes.success) {
          const catMap = {};
          for (const cat of catRes.data.flat) {
            catMap[cat._id] = cat;
          }
          recentRecords = recentRecords.map(item => {
            const cat = catMap[item.categoryId];
            return {
              ...item,
              categoryIcon: cat ? cat.icon : '',
              categoryName: cat ? cat.name : '未知',
              dateDisplay: formatDate(item.date),
            };
          });
        }
      }

      // 查询全部累计（近12个月汇总）
      const allRes = await callFunction('statsService', {
        action: 'monthlySummary',
      });

      let totalIncome = 0;
      let totalExpense = 0;
      if (allRes.success) {
        for (const m of allRes.data) {
          totalIncome += Number(m.income);
          totalExpense += Number(m.expense);
        }
      }

      this.setData({
        monthIncome: monthData.income,
        monthExpense: monthData.expense,
        monthBalance: monthData.balance,
        monthRecordCount: monthData.incomeCount + monthData.expenseCount,
        recentRecords,
        totalIncome: totalIncome.toFixed(2),
        totalExpense: totalExpense.toFixed(2),
        totalBalance: (totalIncome - totalExpense).toFixed(2),
      });
    } catch (err) {
      console.error('[首页数据加载失败]', err);
    }
  },

  // 快捷录入 — 跳转记账 tab
  goRecord() {
    wx.switchTab({ url: '/pages/record/record' });
  },

  // 查看全部记录
  goAllRecords() {
    wx.navigateTo({ url: '/pages/record-detail/record-detail' });
  },

  // 查看统计
  goStatistics() {
    wx.switchTab({ url: '/pages/statistics/statistics' });
  },
});
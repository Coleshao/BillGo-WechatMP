// pages/statistics/statistics.js
const { callFunction } = require('../../utils/request');
const { drawGroupedBarChart, drawBalanceChart, drawPieChart } = require('../../utils/chart');

Page({
  data: {
    loading: false,
    error: '',

    // 分析模式
    activeAnalysis: 'trend', // 'trend' | 'category'

    // 趋势分析
    currentYear: 2026,
    trendData: [],
    yearIncome: '0.00',
    yearExpense: '0.00',
    yearBalance: '0.00',
    yearBalancePositive: true,

    // 类目分布
    catYear: 2026,
    catMonth: 5,

    // 类目数据
    categoryFlat: [],
    topLevelData: [],
    catTotalExpense: '0.00',
    catTotalNum: 0,

    // 二级类目选择
    parentOptions: [],
    selectedParentId: '',
    subCategoryData: [],
    subTotal: 0,
  },

  onLoad() {
    const now = new Date();
    this.setData({
      currentYear: now.getFullYear(),
      catYear: now.getFullYear(),
      catMonth: now.getMonth() + 1,
    });
    this.fetchData();
  },

  onShow() {
    // 登录守卫
    if (!getApp().isLoggedIn()) {
      wx.switchTab({ url: '/pages/mine/mine' });
      return;
    }

    if (this._loaded) {
      this.fetchData();
    }
    this._loaded = true;
  },

  switchAnalysis(e) {
    const { analysis } = e.currentTarget.dataset;
    if (analysis === this.data.activeAnalysis) return;
    this.setData({ activeAnalysis: analysis }, () => {
      setTimeout(() => this.drawCharts(), 200);
    });
  },

  prevTrendYear() {
    this.setData({ currentYear: this.data.currentYear - 1 });
    this.fetchData();
  },

  nextTrendYear() {
    this.setData({ currentYear: this.data.currentYear + 1 });
    this.fetchData();
  },

  async fetchData() {
    this.setData({ loading: true, error: '' });

    try {
      const [trendRes, catRes] = await Promise.all([
        callFunction('statsService', {
          action: 'monthlySummary',
          year: this.data.currentYear,
        }),
        callFunction('categoryService', {
          action: 'list',
          type: 'expense',
        }),
      ]);

      if (!trendRes.success) { this.setData({ error: trendRes.error }); return; }
      if (!catRes.success) { this.setData({ error: catRes.error }); return; }

      const trendData = trendRes.data || [];
      const categoryFlat = catRes.data.flat || [];

      // 预计算年度汇总
      const yearIncome = trendData.reduce((s, d) => s + parseFloat(d.income), 0);
      const yearExpense = trendData.reduce((s, d) => s + parseFloat(d.expense), 0);
      const yearBalance = yearIncome - yearExpense;

      this.setData({
        trendData,
        categoryFlat,
        yearIncome: yearIncome.toFixed(2),
        yearExpense: yearExpense.toFixed(2),
        yearBalance: yearBalance.toFixed(2),
        yearBalancePositive: yearBalance >= 0,
      }, () => {
        this.fetchCategoryDetail();
      });

    } catch (err) {
      this.setData({ error: `[加载失败] ${err.message || '未知错误'}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  async fetchCategoryDetail() {
    try {
      const expenseRes = await callFunction('statsService', {
        action: 'categoryBreakdown',
        year: this.data.catYear,
        month: this.data.catMonth,
      });

      if (!expenseRes.success) return;

      const expenseItems = expenseRes.data.categories || [];
      const catTotalNum = parseFloat(expenseRes.data.total) || 0;

      const topLevelData = this._computeTopLevelData(expenseItems, this.data.categoryFlat);

      const parentOptions = this._computeParentOptions(expenseItems, this.data.categoryFlat);

      let selectedParentId = this.data.selectedParentId;
      if (parentOptions.length > 0) {
        if (!selectedParentId || !parentOptions.some(p => p.id === selectedParentId)) {
          selectedParentId = parentOptions[0].id;
        }
      } else {
        selectedParentId = '';
      }

      const subCategoryData = this._computeSubCategoryData(expenseItems, this.data.categoryFlat, selectedParentId);
      const subTotal = subCategoryData.reduce((s, d) => s + d.value, 0);
      for (const item of subCategoryData) {
        item.pctDisplay = subTotal > 0 ? ((item.value / subTotal) * 100).toFixed(1) : '0.0';
      }

      // 为 topLevelData 预计算显示值
      for (const item of topLevelData) {
        item.amountDisplay = item.amount.toFixed(2);
        item.percent = catTotalNum > 0 ? ((item.amount / catTotalNum) * 100).toFixed(1) : '0.0';
      }

      this.setData({
        expenseItems,
        topLevelData,
        catTotalExpense: expenseRes.data.total || '0.00',
        catTotalNum,
        parentOptions,
        selectedParentId,
        subCategoryData,
        subTotal,
      }, () => {
        setTimeout(() => this.drawCharts(), 150);
      });
    } catch (err) {
      console.error('[fetchCategoryDetail]', err);
    }
  },

  _computeTopLevelData(expenseItems, categoryFlat) {
    const catMap = {};
    for (const cat of categoryFlat) {
      catMap[cat._id] = cat;
    }

    const topMap = {};
    for (const item of expenseItems) {
      const cat = catMap[item.categoryId];
      if (!cat) continue;

      const topId = cat.parentId || cat._id;
      const topCat = cat.parentId ? catMap[cat.parentId] : cat;
      if (!topCat) continue;

      if (!topMap[topId]) {
        topMap[topId] = { id: topId, name: topCat.name, icon: topCat.icon || '📁', amount: 0 };
      }
      topMap[topId].amount += parseFloat(item.amount);
    }

    const result = Object.values(topMap);
    result.sort((a, b) => b.amount - a.amount);
    return result;
  },

  _computeParentOptions(expenseItems, categoryFlat) {
    const catMap = {};
    for (const cat of categoryFlat) {
      catMap[cat._id] = cat;
    }

    const parentSet = new Set();
    for (const item of expenseItems) {
      const cat = catMap[item.categoryId];
      if (cat && cat.parentId) {
        parentSet.add(cat.parentId);
      }
    }

    const options = [];
    for (const pid of parentSet) {
      const parent = catMap[pid];
      if (parent) {
        options.push({ id: pid, name: parent.name, icon: parent.icon || '📁' });
      }
    }
    return options;
  },

  _computeSubCategoryData(expenseItems, categoryFlat, parentId) {
    if (!parentId) return [];

    const catMap = {};
    for (const cat of categoryFlat) {
      catMap[cat._id] = cat;
    }

    const subMap = {};
    for (const item of expenseItems) {
      const cat = catMap[item.categoryId];
      if (!cat || cat.parentId !== parentId) continue;

      if (!subMap[item.categoryId]) {
        subMap[item.categoryId] = {
          name: item.categoryName,
          value: 0,
        };
      }
      subMap[item.categoryId].value += parseFloat(item.amount);
    }

    const result = Object.values(subMap);
    result.sort((a, b) => b.value - a.value);
    for (const item of result) {
      item.valueDisplay = item.value.toFixed(2);
    }
    return result;
  },

  prevCatMonth() {
    let { catYear, catMonth } = this.data;
    catMonth--;
    if (catMonth === 0) { catMonth = 12; catYear--; }
    this.setData({ catYear, catMonth });
    this.fetchCategoryDetail();
  },

  nextCatMonth() {
    let { catYear, catMonth } = this.data;
    catMonth++;
    if (catMonth === 13) { catMonth = 1; catYear++; }
    this.setData({ catYear, catMonth });
    this.fetchCategoryDetail();
  },

  switchParent(e) {
    const { parentid } = e.currentTarget.dataset;
    if (parentid === this.data.selectedParentId) return;

    const subCategoryData = this._computeSubCategoryData(
      this.data.expenseItems,
      this.data.categoryFlat,
      parentid
    );
    const subTotal = subCategoryData.reduce((s, d) => s + d.value, 0);
    for (const item of subCategoryData) {
      item.pctDisplay = subTotal > 0 ? ((item.value / subTotal) * 100).toFixed(1) : '0.0';
    }

    this.setData({ selectedParentId: parentid, subCategoryData, subTotal }, () => {
      setTimeout(() => this.drawCategoryPie('pieSubCategory', this.data.subCategoryData), 150);
    });
  },

  drawCharts() {
    if (this.data.activeAnalysis === 'trend') {
      this.drawTrendCharts();
    } else {
      this.drawCategoryCharts();
    }
  },

  drawTrendCharts() {
    if (!this.data.trendData || this.data.trendData.length === 0) return;

    const chartData = this.data.trendData.map(d => ({
      month: d.month,
      income: parseFloat(d.income) || 0,
      expense: parseFloat(d.expense) || 0,
    }));

    const balanceData = this.data.trendData.map(d => ({
      month: d.month,
      balance: parseFloat(d.balance) || 0,
    }));

    const query = wx.createSelectorQuery().in(this);
    query.select('#barIncomeExpense').boundingClientRect();
    query.select('#barBalance').boundingClientRect();
    query.exec(res => {
      if (res[0]) {
        drawGroupedBarChart(this, 'barIncomeExpense', res[0].width, res[0].height, chartData);
      }
      if (res[1]) {
        drawBalanceChart(this, 'barBalance', res[1].width, res[1].height, balanceData);
      }
    });
  },

  drawCategoryCharts() {
    if (this.data.topLevelData && this.data.topLevelData.length > 0) {
      this.drawCategoryPie('pieTopLevel', this.data.topLevelData.map(d => ({
        name: d.name,
        value: d.amount,
      })));
    }

    if (this.data.subCategoryData && this.data.subCategoryData.length > 0) {
      this.drawCategoryPie('pieSubCategory', this.data.subCategoryData);
    }
  },

  drawCategoryPie(canvasId, data) {
    const query = wx.createSelectorQuery().in(this);
    query.select('#' + canvasId).boundingClientRect();
    query.exec(res => {
      if (!res[0]) return;
      drawPieChart(this, canvasId, res[0].width, res[0].height, data);
    });
  },

  drillDownToDetail(e) {
    const { type, categoryId } = e.currentTarget.dataset;
    const { catYear, catMonth } = this.data;
    let url = `/pages/record-detail/record-detail?month=${catYear}-${String(catMonth).padStart(2, '0')}`;
    if (type) url += `&type=${type}`;
    if (categoryId) url += `&categoryId=${categoryId}`;
    wx.navigateTo({ url });
  },

  onPullDownRefresh() {
    this.fetchData();
    wx.stopPullDownRefresh();
  },
});
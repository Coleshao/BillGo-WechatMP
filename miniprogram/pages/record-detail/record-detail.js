// pages/record-detail/record-detail.js
const { callFunction } = require('../../utils/request');
const { formatMoney, formatShortDate } = require('../../utils/format');

Page({
  data: {
    loading: false,
    error: '',
    list: [],
    total: 0,
    pageNum: 1,
    pageSize: 20,
    hasMore: false,

    // 类目映射（用于展示类目名称）
    categoryMap: {},

    // 筛选条件（从图表下钻时传入）
    type: '',
    categoryId: '',
    startDate: '',
    endDate: '',
    month: '', // 格式：YYYY-MM
  },

  onLoad(options) {
    // 解析路由参数（图表下钻时传入）
    if (options.type) this.data.type = options.type;
    if (options.categoryId) this.data.categoryId = options.categoryId;
    if (options.startDate) this.data.startDate = options.startDate;
    if (options.endDate) this.data.endDate = options.endDate;
    if (options.month) {
      // month=YYYY-MM 格式，转换为 startDate 和 endDate
      const [year, mon] = options.month.split('-');
      const monthStr = mon.padStart(2, '0');
      this.data.startDate = `${year}-${monthStr}-01`;
      const lastDay = new Date(Number(year), Number(mon), 0).getDate();
      this.data.endDate = `${year}-${monthStr}-${String(lastDay).padStart(2, '0')}`;
    }

    this.loadCategories().then(() => this.fetchData());
  },

  // 加载类目列表（用于展示类目名称）
  async loadCategories() {
    try {
      const res = await callFunction('categoryService', {
        action: 'list',
      });
      if (res.success) {
        const catMap = {};
        for (const cat of res.data.flat) {
          catMap[cat._id] = cat;
        }
        this.setData({ categoryMap: catMap });
      }
    } catch (err) {
      console.error('[加载类目失败]', err);
    }
  },

  async fetchData() {
    this.setData({ loading: true, error: '' });

    try {
      const res = await callFunction('billService', {
        action: 'list',
        type: this.data.type,
        categoryId: this.data.categoryId,
        startDate: this.data.startDate,
        endDate: this.data.endDate,
        pageSize: this.data.pageSize,
        pageNum: this.data.pageNum,
      });

      if (!res.success) {
        this.setData({ error: res.error });
        return;
      }

      // 格式化日期展示 + 处理备注
      const formattedList = res.data.list.map(item => {
        const catInfo = this.data.categoryMap[item.categoryId] || {};
        return {
          ...item,
          dateDisplay: formatShortDate(item.date),
          // 备注为空时默认展示类目名称
          displayNote: item.note || catInfo.name || '',
          categoryName: catInfo.name || '',
          categoryIcon: catInfo.icon || '',
        };
      });

      this.setData({
        list: this.data.pageNum === 1 ? formattedList : [...this.data.list, ...formattedList],
        total: res.data.total,
        hasMore: res.data.hasMore,
      });
    } catch (err) {
      this.setData({ error: `[加载失败] ${err.message || '未知错误'}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  // 加载更多
  loadMore() {
    if (!this.data.hasMore || this.data.loading) return;
    this.setData({ pageNum: this.data.pageNum + 1 });
    this.fetchData();
  },

  // 编辑单条
  editRecord(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/record/record?id=${id}&mode=edit`,
    });
  },

  // 删除单条
  async deleteRecord(e) {
    const { id } = e.currentTarget.dataset;

    const confirm = await wx.showModal({
      title: '确认删除',
      content: '删除后无法恢复，确定要删除这条记录吗？',
    });

    if (!confirm.confirm) return;

    try {
      const res = await callFunction('billService', {
        action: 'delete',
        id,
      });

      if (!res.success) {
        wx.showToast({ title: res.error, icon: 'none' });
        return;
      }

      wx.showToast({ title: '已删除', icon: 'success' });

      // 刷新列表
      this.setData({ pageNum: 1 });
      this.fetchData();
    } catch (err) {
      wx.showToast({ title: `[删除失败] ${err.message || '未知错误'}`, icon: 'none' });
    }
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.setData({ pageNum: 1 });
    this.fetchData();
    wx.stopPullDownRefresh();
  },

  // 上拉触底
  onReachBottom() {
    this.loadMore();
  },
});
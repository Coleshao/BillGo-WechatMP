// pages/record/record.js
const { callFunction } = require('../../utils/request');

Page({
  data: {
    // 页面状态
    loading: false,
    submitting: false,
    error: '',

    // 编辑模式
    editId: '',
    isEdit: false,

    // 收支类型
    recordType: 'expense',

    // 金额（元，字符串，由输入框控制格式）
    amount: '',

    // 类目
    categories: [],
    categoryMap: {},
    selectedCategory: null,
    selectedSubCategory: null,
    showSubCategory: false,
    parentCategory: null,

    // 日期
    date: '',
    dateString: '',

    // 备注
    note: '',

    // 提交按钮是否可用
    canSubmit: false,

    // 提交反馈
    submitResult: null,
  },

  onLoad(options) {
    // 登录守卫
    if (!getApp().isLoggedIn()) {
      wx.switchTab({ url: '/pages/mine/mine' });
      return;
    }

    // 初始化日期为今天
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${d}`;
    this.setData({
      date: dateStr,
      dateString: `${y}年${m}月${d}日`,
    });

    // 编辑模式：记录下 editId，后面加载完成后填充数据
    if (options.mode === 'edit' && options.id) {
      this.data.editId = options.id;
      this.data.isEdit = true;
      wx.setNavigationBarTitle({ title: '编辑账单' });
    }

    // 初始化预设类目 + 加载类目
    this.initAndLoad();
  },

  onShow() {
    // 登录守卫
    if (!getApp().isLoggedIn()) {
      wx.switchTab({ url: '/pages/mine/mine' });
      return;
    }
    // 如果之前因未登录被拦截，页面数据未加载，需要初始化
    if (!this._initialized) {
      this.initAndLoad();
      this._initialized = true;
    }
  },

  async initAndLoad() {
    this.setData({ loading: true, error: '' });
    try {
      // 1. 尝试初始化预设类目（幂等，重复调用不会重复写入）
      await callFunction('initDB', { action: 'initCategories' });

      // 2. 加载类目列表
      const res = await callFunction('categoryService', {
        action: 'list',
        type: this.data.recordType,
      });

      if (!res.success) {
        this.setData({ error: res.error });
        return;
      }

      // 构建 categoryMap 方便查找
      const catMap = {};
      for (const cat of res.data.flat) {
        catMap[cat._id] = cat;
      }

      this.setData({
        categories: res.data.list,
        categoryMap: catMap,
      });

      // 编辑模式：加载完成后填充账单数据
      if (this.data.editId) {
        await this.loadBillData();
      }

      this._initialized = true;
    } catch (err) {
      this.setData({ error: `[加载失败] ${err.message || '未知错误'}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  // === 编辑模式：加载账单数据 ===
  async loadBillData() {
    this.setData({ loading: true });
    try {
      const res = await callFunction('billService', {
        action: 'get',
        id: this.data.editId,
      });

      if (!res.success) {
        this.setData({ error: res.error || '加载账单失败' });
        return;
      }

      const bill = res.data;
      const cat = this.data.categoryMap[bill.categoryId] || null;

      const dateObj = new Date(bill.date);
      const y = dateObj.getFullYear();
      const m = String(dateObj.getMonth() + 1).padStart(2, '0');
      const d = String(dateObj.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${d}`;

      const newValues = {
        amount: String(bill.amount),
        recordType: bill.type,
        selectedCategory: cat,
        date: dateStr,
        dateString: `${y}年${m}月${d}日`,
        note: bill.note || '',
      };
      newValues.canSubmit = this._computeCanSubmit(newValues);
      this.setData(newValues);
    } catch (err) {
      this.setData({ error: `[加载账单失败] ${err.message || '未知错误'}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  // === 计算提交按钮状态（基于当前 + 即将更新的值） ===
  _computeCanSubmit(newValues) {
    const amount = newValues && newValues.amount !== undefined ? newValues.amount : this.data.amount;
    const selectedCategory = newValues && newValues.selectedCategory !== undefined ? newValues.selectedCategory : this.data.selectedCategory;
    const submitting = newValues && newValues.submitting !== undefined ? newValues.submitting : this.data.submitting;
    return amount !== '' && selectedCategory !== null && !submitting;
  },

  // === 收支类型切换 ===
  switchType(e) {
    const type = e.currentTarget.dataset.type;
    if (type === this.data.recordType) return;

    const newValues = {
      recordType: type,
      selectedCategory: null,
      selectedSubCategory: null,
      showSubCategory: false,
    };
    newValues.canSubmit = this._computeCanSubmit(newValues);

    this.setData(newValues);
    this.loadCategoriesByType(type);
  },

  async loadCategoriesByType(type) {
    this.setData({ loading: true });
    try {
      const res = await callFunction('categoryService', {
        action: 'list',
        type,
      });
      if (res.success) {
        this.setData({
          categories: res.data.list,
          categoryMap: (() => {
            const m = {};
            for (const cat of res.data.flat) m[cat._id] = cat;
            return m;
          })(),
        });
      }
    } finally {
      this.setData({ loading: false });
    }
  },

  // === 金额输入 ===
  onAmountInput(e) {
    const newValues = { amount: e.detail.value };
    newValues.canSubmit = this._computeCanSubmit(newValues);
    this.setData(newValues);
  },

  // === 类目选择 ===
  selectCategory(e) {
    const { id } = e.currentTarget.dataset;
    const cat = this.data.categoryMap[id];
    if (!cat) return;

    // 如果有子类目，展开子类目视图
    const catInTree = this.findInTree(this.data.categories, id);
    if (catInTree && catInTree.children && catInTree.children.length > 0) {
      this.setData({
        showSubCategory: true,
        parentCategory: catInTree,
      });
    } else {
      // 直接选择
      const newValues = { selectedCategory: cat };
      newValues.canSubmit = this._computeCanSubmit(newValues);
      this.setData(newValues);
    }
  },

  selectSubCategory(e) {
    const { id } = e.currentTarget.dataset;
    const cat = this.data.categoryMap[id];
    if (!cat) return;

    const newValues = { selectedCategory: cat };
    newValues.canSubmit = this._computeCanSubmit(newValues);
    this.setData(newValues);
  },

  backToParentCategories() {
    this.setData({
      showSubCategory: false,
      parentCategory: null,
    });
  },

  findInTree(tree, id) {
    for (const node of tree) {
      if (node._id === id) return node;
      if (node.children) {
        const found = this.findInTree(node.children, id);
        if (found) return found;
      }
    }
    return null;
  },

  // === 日期选择 ===
  onDateChange(e) {
    const val = e.detail.value;
    const parts = val.split('-');
    this.setData({
      date: val,
      dateString: `${parts[0]}年${parts[1]}月${parts[2]}日`,
    });
  },

  // === 备注输入 ===
  onNoteInput(e) {
    this.setData({ note: e.detail.value });
  },

  // === 表单校验 ===
  validate() {
    const { amount, selectedCategory } = this.data;

    if (!amount || Number(amount) <= 0) {
      wx.showToast({ title: '[校验失败] 请输入金额', icon: 'none' });
      return false;
    }

    if (isNaN(Number(amount))) {
      wx.showToast({ title: '[校验失败] 金额格式不正确', icon: 'none' });
      return false;
    }

    if (!selectedCategory) {
      wx.showToast({ title: '[校验失败] 请选择记账类目', icon: 'none' });
      return false;
    }

    return true;
  },

  // === 提交 ===
  async submit() {
    if (!this.data.canSubmit) return;
    if (!this.validate()) return;

    const submitNewValues = { submitting: true };
    submitNewValues.canSubmit = this._computeCanSubmit(submitNewValues);
    this.setData(submitNewValues);

    try {
      const res = await callFunction('billService', {
        action: this.data.editId ? 'update' : 'add',
        id: this.data.editId || undefined,
        amount: this.data.amount,
        type: this.data.recordType,
        categoryId: this.data.selectedCategory._id,
        date: this.data.date,
        note: this.data.note,
      });

      if (!res.success) {
        wx.showToast({ title: res.error, icon: 'none' });
        const failValues = { submitting: false };
        failValues.canSubmit = this._computeCanSubmit(failValues);
        this.setData(failValues);
        return;
      }

      // 提交成功
      wx.showToast({ title: this.data.editId ? '修改成功' : '记账成功', icon: 'success' });

      if (this.data.editId) {
        // 编辑模式：返回上一页
        setTimeout(() => wx.navigateBack(), 1500);
      } else {
        // 新增模式：重置表单，留在当前页
        this.setData({
          amount: '',
          selectedCategory: null,
          selectedSubCategory: null,
          showSubCategory: false,
          parentCategory: null,
          note: '',
          submitting: false,
          canSubmit: false,
        });
      }
    } catch (err) {
      wx.showToast({
        title: err.message ? `[提交失败] ${err.message}` : '[提交失败] 未知错误',
        icon: 'none',
      });
      const catchValues = { submitting: false };
      catchValues.canSubmit = this._computeCanSubmit(catchValues);
      this.setData(catchValues);
    }
  },

  // === 跳转到类目管理 ===
  goCategoryManage() {
    wx.navigateTo({ url: '/pages/category/category?type=' + this.data.recordType });
  },
});
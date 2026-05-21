// pages/category/category.js
const { callFunction } = require('../../utils/request');

Page({
  data: {
    loading: false,
    error: '',
    categoryType: '', // 'expense' or 'income'

    // 类目树
    categories: [],

    // 新增子类目（内联）
    addingParentId: '',
    addName: '',
    addIcon: '📁',

    // 新增一级类目（内联）
    addingTopLevel: false,

    // 编辑弹窗
    showEditModal: false,
    editCategoryId: '',
    editForm: {
      name: '',
      icon: '📁',
    },

    iconList: ['🍔', '🚗', '🛒', '🎮', '📱', '🏥', '📚', '🏠', '💼', '🎁', '💰', '💵', '📈', '🏆', '✨', '📁'],
  },

  onLoad(options) {
    const type = options.type || '';
    this.setData({ categoryType: type });
    wx.setNavigationBarTitle({
      title: type === 'income' ? '收入类目管理' : '支出类目管理',
    });
    this.fetchCategories();
  },

  async fetchCategories() {
    this.setData({ loading: true, error: '' });
    try {
      const res = await callFunction('categoryService', {
        action: 'list',
        type: this.data.categoryType || undefined,
      });
      if (!res.success) {
        this.setData({ error: res.error });
        return;
      }
      this.setData({ categories: res.data.list });
    } catch (err) {
      this.setData({ error: `[加载失败] ${err.message || '未知错误'}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  // === 新增子类目 ===
  addChild(e) {
    const { parentid } = e.currentTarget.dataset;
    this.setData({
      addingParentId: parentid,
      addName: '',
      addIcon: '📁',
      addingTopLevel: false,
    });
  },

  // === 新增一级类目 ===
  addTopLevel() {
    this.setData({
      addingTopLevel: true,
      addName: '',
      addIcon: '📁',
      addingParentId: '',
    });
  },

  // === 内联添加输入 ===
  onAddNameInput(e) {
    this.setData({ addName: e.detail.value });
  },

  onSelectAddIcon(e) {
    const { icon } = e.currentTarget.dataset;
    this.setData({ addIcon: icon });
  },

  onAddIconInput(e) {
    this.setData({ addIcon: e.detail.value });
  },

  // === 确认新增子类目 ===
  async confirmAddChild() {
    const name = this.data.addName.trim();
    if (!name) {
      wx.showToast({ title: '请输入类目名称', icon: 'none' });
      return;
    }
    if (name.length > 10) {
      wx.showToast({ title: '名称不能超过10个字', icon: 'none' });
      return;
    }
    if (!this.data.addIcon) {
      wx.showToast({ title: '请输入或选择一个图标', icon: 'none' });
      return;
    }

    this.setData({ loading: true });
    try {
      const res = await callFunction('categoryService', {
        action: 'add',
        name,
        icon: this.data.addIcon,
        type: this.data.categoryType,
        parentId: this.data.addingParentId,
      });
      if (!res.success) {
        wx.showToast({ title: res.error, icon: 'none' });
        return;
      }
      wx.showToast({ title: '添加成功', icon: 'success' });
      this.setData({ addingParentId: '', addName: '', addIcon: '📁' });
      this.fetchCategories();
    } catch (err) {
      wx.showToast({ title: `[添加失败] ${err.message || '未知错误'}`, icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  },

  // === 确认新增一级类目 ===
  async confirmAddTopLevel() {
    const name = this.data.addName.trim();
    if (!name) {
      wx.showToast({ title: '请输入类目名称', icon: 'none' });
      return;
    }
    if (name.length > 10) {
      wx.showToast({ title: '名称不能超过10个字', icon: 'none' });
      return;
    }
    if (!this.data.addIcon) {
      wx.showToast({ title: '请输入或选择一个图标', icon: 'none' });
      return;
    }

    this.setData({ loading: true });
    try {
      const res = await callFunction('categoryService', {
        action: 'add',
        name,
        icon: this.data.addIcon,
        type: this.data.categoryType,
      });
      if (!res.success) {
        wx.showToast({ title: res.error, icon: 'none' });
        return;
      }
      wx.showToast({ title: '添加成功', icon: 'success' });
      this.setData({ addingTopLevel: false, addName: '', addIcon: '📁' });
      this.fetchCategories();
    } catch (err) {
      wx.showToast({ title: `[添加失败] ${err.message || '未知错误'}`, icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  },

  // === 取消内联添加 ===
  cancelAddChild() {
    this.setData({ addingParentId: '', addName: '', addIcon: '📁' });
  },
  cancelAddTopLevel() {
    this.setData({ addingTopLevel: false, addName: '', addIcon: '📁' });
  },

  // === 删除类目 ===
  async deleteCategory(e) {
    const { id } = e.currentTarget.dataset;

    const confirm = await wx.showModal({
      title: '确认删除',
      content: '删除后无法恢复，确定要删除这个分类吗？',
    });
    if (!confirm.confirm) return;

    try {
      const res = await callFunction('categoryService', {
        action: 'delete',
        id,
      });
      if (!res.success) {
        wx.showToast({ title: res.error, icon: 'none' });
        return;
      }
      wx.showToast({ title: '已删除', icon: 'success' });
      this.fetchCategories();
    } catch (err) {
      wx.showToast({ title: `[删除失败] ${err.message || '未知错误'}`, icon: 'none' });
    }
  },

  // === 编辑弹窗 ===
  showEdit(e) {
    const { id } = e.currentTarget.dataset;
    const cat = this.findCategoryById(id);
    if (!cat) return;

    this.setData({
      showEditModal: true,
      editCategoryId: id,
      editForm: {
        name: cat.name,
        icon: cat.icon || '📁',
      },
    });
  },

  findCategoryById(id) {
    for (const cat of this.data.categories) {
      if (cat._id === id) return cat;
      if (cat.children) {
        const found = this.findCategoryByIdFromList(id, cat.children);
        if (found) return found;
      }
    }
    return null;
  },

  findCategoryByIdFromList(id, list) {
    for (const cat of list) {
      if (cat._id === id) return cat;
    }
    return null;
  },

  onEditInputChange(e) {
    const { field } = e.currentTarget.dataset;
    this.setData({ [`editForm.${field}`]: e.detail.value });
  },

  onSelectEditIcon(e) {
    const { icon } = e.currentTarget.dataset;
    this.setData({ 'editForm.icon': icon });
  },

  onEditIconInput(e) {
    this.setData({ 'editForm.icon': e.detail.value });
  },

  async confirmEdit() {
    const { editForm, editCategoryId } = this.data;
    if (!editForm.name.trim()) {
      wx.showToast({ title: '请输入名称', icon: 'none' });
      return;
    }
    if (!editForm.icon) {
      wx.showToast({ title: '请输入或选择一个图标', icon: 'none' });
      return;
    }

    this.setData({ loading: true });
    try {
      const res = await callFunction('categoryService', {
        action: 'update',
        id: editCategoryId,
        name: editForm.name.trim(),
        icon: editForm.icon,
      });
      if (!res.success) {
        wx.showToast({ title: res.error, icon: 'none' });
        return;
      }
      wx.showToast({ title: '修改成功', icon: 'success' });
      this.setData({ showEditModal: false });
      this.fetchCategories();
    } catch (err) {
      wx.showToast({ title: `[修改失败] ${err.message || '未知错误'}`, icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  },

  onCloseModal() {
    this.setData({ showEditModal: false });
  },
  onStopPropagation() {},
});
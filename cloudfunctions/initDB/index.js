/**
 * initDB 云函数
 * 功能：首次启动时写入预设数据（类目）
 * 调用时机：用户首次打开小程序，检测到该类目为空时调用
 * 幂等设计：重复调用不会重复写入
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

/**
 * 预设支出类目（一级 + 二级，共10组）
 * 使用 emoji 作为图标，无需额外资源
 */
const PRESET_EXPENSE_CATEGORIES = [
  {
    name: '餐饮', icon: '🍜', type: 'expense',
    children: [
      { name: '早午晚餐', icon: '🍚' },
      { name: '外卖', icon: '📦' },
      { name: '零食水果', icon: '🍎' },
      { name: '聚餐', icon: '🍻' },
    ]
  },
  {
    name: '交通', icon: '🚗', type: 'expense',
    children: [
      { name: '公共交通', icon: '🚌' },
      { name: '打车', icon: '🚕' },
      { name: '加油充电', icon: '⛽' },
      { name: '停车费', icon: '🅿️' },
    ]
  },
  {
    name: '购物', icon: '🛒', type: 'expense',
    children: [
      { name: '服装鞋帽', icon: '👔' },
      { name: '数码产品', icon: '📱' },
      { name: '家居家装', icon: '🏠' },
      { name: '日用百货', icon: '🧴' },
    ]
  },
  {
    name: '住房', icon: '🏠', type: 'expense',
    children: [
      { name: '房租', icon: '🔑' },
      { name: '水电燃气', icon: '💡' },
      { name: '物业费', icon: '🏢' },
      { name: '维修', icon: '🔧' },
    ]
  },
  {
    name: '娱乐', icon: '🎮', type: 'expense',
    children: [
      { name: '电影演出', icon: '🎬' },
      { name: '游戏', icon: '🎮' },
      { name: '运动健身', icon: '🏃' },
      { name: '旅游', icon: '✈️' },
    ]
  },
  {
    name: '医疗', icon: '💊', type: 'expense',
    children: [
      { name: '门诊', icon: '🏥' },
      { name: '药品', icon: '💊' },
      { name: '体检', icon: '📋' },
      { name: '住院', icon: '🛏️' },
    ]
  },
  {
    name: '教育', icon: '📚', type: 'expense',
    children: [
      { name: '课程培训', icon: '📖' },
      { name: '书籍', icon: '📕' },
      { name: '考试报名', icon: '📝' },
    ]
  },
  {
    name: '通讯', icon: '📱', type: 'expense',
    children: [
      { name: '话费', icon: '📞' },
      { name: '宽带', icon: '🌐' },
      { name: '快递', icon: '📦' },
    ]
  },
  {
    name: '人情', icon: '🎁', type: 'expense',
    children: [
      { name: '送礼', icon: '🎁' },
      { name: '红包', icon: '🧧' },
      { name: '请客', icon: '🍽️' },
      { name: '捐赠', icon: '❤️' },
    ]
  },
  { name: '其他支出', icon: '💸', type: 'expense', children: [] },
];

/** 预设收入类目 */
const PRESET_INCOME_CATEGORIES = [
  { name: '工资', icon: '💰', type: 'income', children: [] },
  { name: '奖金', icon: '🧧', type: 'income', children: [] },
  { name: '兼职', icon: '💼', type: 'income', children: [] },
  { name: '理财', icon: '📈', type: 'income', children: [] },
  { name: '报销', icon: '🧾', type: 'income', children: [] },
  { name: '其他收入', icon: '📥', type: 'income', children: [] },
];

/** 将预设类目扁平化为数据库记录 */
function flattenCategories(list, userId, startOrder) {
  const records = [];
  let order = startOrder;

  for (const parent of list) {
    // 写入一级类目
    const parentId = `${userId}_${parent.name}`;
    records.push({
      _id: parentId,
      userId,
      name: parent.name,
      icon: parent.icon,
      type: parent.type,
      parentId: null,
      isSystem: true,
      order: order++,
      isDeleted: false,
      createTime: new Date(),
    });

    // 写入二级类目
    for (const child of (parent.children || [])) {
      records.push({
        userId,
        name: child.name,
        icon: child.icon,
        type: parent.type,
        parentId,
        isSystem: true,
        order: order++,
        isDeleted: false,
        createTime: new Date(),
      });
    }
  }

  return records;
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const userId = wxContext.OPENID;

  if (!userId) {
    return { success: false, error: '[初始化失败] 无法获取用户身份，请重新登录' };
  }

  try {
    // 检查是否已初始化（防止重复写入）
    const existingCount = await db.collection('categories')
      .where({ userId, isSystem: true, isDeleted: false })
      .count();

    if (existingCount.total > 0) {
      return { success: true, data: { message: '系统预设类目已存在，跳过初始化' } };
    }

    // 生成所有预设类目记录
    const expenseRecords = flattenCategories(PRESET_EXPENSE_CATEGORIES, userId, 0);
    const incomeRecords = flattenCategories(PRESET_INCOME_CATEGORIES, userId, 100);
    const allRecords = [...expenseRecords, ...incomeRecords];

    // 批量写入（云开发单次 add 支持批量）
    const batchSize = 20;
    for (let i = 0; i < allRecords.length; i += batchSize) {
      const batch = allRecords.slice(i, i + batchSize);
      await db.collection('categories').add({ data: batch });
    }

    return {
      success: true,
      data: {
        message: '初始化完成',
        totalCategories: allRecords.length,
      }
    };
  } catch (err) {
    console.error('[initDB] 初始化失败:', err);
    return { success: false, error: `[初始化失败] 服务器内部错误：${err.message || '未知错误'}` };
  }
};
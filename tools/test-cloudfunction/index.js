// 测试数据生成云函数
const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

// 金额转换: 元 -> 分
function yuanToCent(yuan) {
  return Math.round(parseFloat(yuan) * 100);
}

// 获取预设类目（按名称查找 categoryId）
async function getCategoryMap(userId) {
  const cats = await db.collection('categories')
    .where({ userId, isDeleted: false })
    .get();
  const map = {};
  for (const c of cats.data) {
    map[c.name] = c._id;
  }
  return map;
}

// 生成随机日期
function randomDate(startDate, endDate) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const randomTime = start.getTime() + Math.random() * (end.getTime() - start.getTime());
  return new Date(randomTime);
}

// 生成测试账单数据
function generateBills(count, catMap) {
  const bills = [];
  const now = new Date();

  // 支出类目名称（需与 initDB 预设类目一致）
  const expenseCategoryNames = [
    '早午晚餐', '外卖', '零食水果', '聚餐',
    '公共交通', '打车', '加油充电', '停车费',
    '服装鞋帽', '数码产品', '家居家装', '日用百货',
    '房租', '水电燃气', '物业费', '维修',
    '电影演出', '游戏', '运动健身', '旅游',
    '药品', '门诊',
    '话费', '宽带', '快递',
    '送礼', '红包', '请客',
  ];

  // 收入类目名称
  const incomeCategoryNames = [
    '工资', '奖金', '兼职', '理财', '报销', '其他收入',
  ];

  for (let i = 0; i < count; i++) {
    const isExpense = Math.random() > 0.2;
    const categoryNames = isExpense ? expenseCategoryNames : incomeCategoryNames;
    const catName = categoryNames[Math.floor(Math.random() * categoryNames.length)];
    const categoryId = catMap[catName];

    // 金额范围
    let amount;
    if (catName === '房租') {
      amount = (Math.random() * 2000 + 3000).toFixed(2);
    } else if (catName === '加油充电') {
      amount = (Math.random() * 300 + 200).toFixed(2);
    } else if (catName === '游戏') {
      amount = (Math.random() * 98 + 6).toFixed(2);
    } else if (['早午晚餐', '外卖', '零食水果', '公共交通', '快递'].includes(catName)) {
      amount = (Math.random() * 30 + 5).toFixed(2);
    } else if (['聚餐', '请客'].includes(catName)) {
      amount = (Math.random() * 80 + 20).toFixed(2);
    } else if (['打车', '电影演出', '运动健身'].includes(catName)) {
      amount = (Math.random() * 150 + 30).toFixed(2);
    } else if (['工资', '奖金', '兼职', '报销'].includes(catName)) {
      amount = (Math.random() * 5000 + 8000).toFixed(2);
    } else if (['理财', '其他收入'].includes(catName)) {
      amount = (Math.random() * 1000 + 100).toFixed(2);
    } else {
      amount = (Math.random() * 500 + 50).toFixed(2);
    }

    // 最近6个月内的随机日期
    const date = randomDate(
      new Date(now.getFullYear(), now.getMonth() - 5, 1),
      now
    );

    const noteOptions = isExpense
      ? ['和朋友一起', '必需品', '网购', '实体店购买', '计划内支出']
      : ['工资收入', '项目奖金', '副业收入', '投资回报', '报销款'];

    bills.push({
      amount: yuanToCent(amount),
      type: isExpense ? 'expense' : 'income',
      categoryId: categoryId || '',
      date: date,
      note: noteOptions[Math.floor(Math.random() * noteOptions.length)],
      source: 'manual',
      images: [],
      createTime: db.serverDate(),
      updateTime: db.serverDate(),
    });
  }

  return bills;
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const userId = wxContext.OPENID;

  if (!userId) {
    return { success: false, error: '[身份验证失败] 无法获取用户身份' };
  }

  try {
    const { count = 50, clear = false } = event;

    // 获取类目映射
    const catMap = await getCategoryMap(userId);

    if (Object.keys(catMap).length === 0) {
      return { success: false, error: '[生成失败] 请先初始化类目（点击「初始化类目」按钮）' };
    }

    // 清空当前用户的现有数据
    if (clear) {
      const existing = await db.collection('consumption')
        .where({ userId })
        .get();
      if (existing.data.length > 0) {
        // 逐条删除
        for (const doc of existing.data) {
          await db.collection('consumption').doc(doc._id).remove();
        }
        console.log(`已清空 ${existing.data.length} 条账单记录`);
      }
    }

    // 生成测试数据
    const testBills = generateBills(count, catMap);

    // 逐条插入（云开发批量 add 有限制）
    for (let i = 0; i < testBills.length; i++) {
      await db.collection('consumption').add({
        data: { userId, ...testBills[i] },
      });
    }

    return {
      success: true,
      data: {
        inserted: testBills.length,
        message: `成功生成 ${testBills.length} 条测试数据`,
      },
    };
  } catch (err) {
    console.error('生成测试数据失败:', err);
    return {
      success: false,
      error: `[生成测试数据失败] ${err.message}`,
    };
  }
};
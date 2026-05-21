/**
 * statsService 云函数
 * 功能：消费统计聚合查询
 * 金额返回统一为"元"字符串（保留两位小数）
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

function success(data) {
  return { success: true, data };
}

function fail(error) {
  return { success: false, error };
}

/** 分 → 元 */
function centToYuan(cent) {
  return (cent / 100).toFixed(2);
}

/** 获取某个月第一天的 0 点 */
function monthStart(year, month) {
  return new Date(year, month - 1, 1, 0, 0, 0);
}

/** 获取某个月最后一天的 23:59:59 */
function monthEnd(year, month) {
  return new Date(year, month, 0, 23, 59, 59, 999);
}

/**
 * 月度收支汇总
 * 输入：{ year?, month? }
 *   - 不传 year/month：返回近12个月
 *   - 只传 year：返回该年各月
 *   - 传 year+month：只返回该月
 */
async function doMonthlySummary(event) {
  const userId = event._userId;
  const now = new Date();
  let year = event.year || now.getFullYear();
  const targetMonth = event.month || null;

  // 确定要查询的月份列表
  const months = [];
  if (targetMonth) {
    months.push({ year, month: targetMonth });
  } else if (event.year) {
    // 指定年份的12个月
    for (let m = 1; m <= 12; m++) {
      months.push({ year, month: m });
    }
  } else {
    // 近12个月
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ year: d.getFullYear(), month: d.getMonth() + 1 });
    }
  }

  // 逐月查询
  const result = [];
  for (const { year: y, month: m } of months) {
    const start = monthStart(y, m);
    const end = monthEnd(y, m);

    // 查询收入
    const incomeResult = await db.collection('consumption')
      .where({
        userId,
        type: 'income',
        date: _.and(_.gte(start), _.lte(end)),
      })
      .get();

    // 查询支出
    const expenseResult = await db.collection('consumption')
      .where({
        userId,
        type: 'expense',
        date: _.and(_.gte(start), _.lte(end)),
      })
      .get();

    const incomeTotal = incomeResult.data.reduce((sum, item) => sum + item.amount, 0);
    const expenseTotal = expenseResult.data.reduce((sum, item) => sum + item.amount, 0);

    result.push({
      year: y,
      month: m,
      income: centToYuan(incomeTotal),
      expense: centToYuan(expenseTotal),
      balance: centToYuan(incomeTotal - expenseTotal),
      incomeCount: incomeResult.data.length,
      expenseCount: expenseResult.data.length,
    });
  }

  return success(result);
}

/**
 * 类目支出占比
 * 输入：{ year, month? }
 * 返回该类目类目及其子类目
 */
async function doCategoryBreakdown(event) {
  const userId = event._userId;
  const now = new Date();
  const year = event.year || now.getFullYear();
  const month = event.month || null;

  // 计算日期范围
  let start, end;
  if (month) {
    start = monthStart(year, month);
    end = monthEnd(year, month);
  } else {
    start = monthStart(year, 1);
    end = monthEnd(year, 12);
  }

  // 查询该时间范围内的全部支出
  const bills = await db.collection('consumption')
    .where({
      userId,
      type: 'expense',
      date: _.and(_.gte(start), _.lte(end)),
    })
    .get();

  if (bills.data.length === 0) {
    return success({ categories: [], total: '0.00' });
  }

  // 按 categoryId 聚合
  const amountMap = {};
  const countMap = {};
  for (const bill of bills.data) {
    const catId = bill.categoryId;
    amountMap[catId] = (amountMap[catId] || 0) + bill.amount;
    countMap[catId] = (countMap[catId] || 0) + 1;
  }

  // 获取涉及的类目信息
  const catIds = Object.keys(amountMap);
  const categories = await db.collection('categories')
    .where({ _id: _.in(catIds) })
    .get();

  const catMap = {};
  for (const cat of categories.data) {
    catMap[cat._id] = cat;
  }

  // 组装返回
  let totalCent = 0;
  const breakdown = catIds.map(catId => {
    const cent = amountMap[catId];
    totalCent += cent;
    const cat = catMap[catId];
    return {
      categoryId: catId,
      categoryName: cat ? cat.name : '未知类目',
      icon: cat ? cat.icon : '❓',
      parentId: cat ? cat.parentId : null,
      amount: centToYuan(cent),
      count: countMap[catId],
    };
  });

  // 合并二级类目到一级（可选：前端也可做，这里提供合并版）
  // 按一级/二级排序
  breakdown.sort((a, b) => Number(b.amount) - Number(a.amount));

  return success({
    categories: breakdown,
    total: centToYuan(totalCent),
    count: bills.data.length,
  });
}

/**
 * 获取月度预算执行情况
 * 输入：{ year, month? }
 */
async function doBudgetExecution(event) {
  const userId = event._userId;
  const now = new Date();
  const year = event.year || now.getFullYear();
  const month = event.month || (now.getMonth() + 1);

  // 查询年度预算
  const yearlyBudget = await db.collection('budgets')
    .where({ userId, type: 'yearly', year })
    .get();

  const start = monthStart(year, month);
  const end = monthEnd(year, month);

  // 当月实际支出
  const expenseResult = await db.collection('consumption')
    .where({
      userId,
      type: 'expense',
      date: _.and(_.gte(start), _.lte(end)),
    })
    .get();
  const expenseCent = expenseResult.data.reduce((sum, item) => sum + item.amount, 0);

  return success({
    yearlyBudget: yearlyBudget.data.length > 0 ? centToYuan(yearlyBudget.data[0].amount) : null,
    currentExpense: centToYuan(expenseCent),
    recordCount: expenseResult.data.length,
    year,
    month,
  });
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const userId = wxContext.OPENID;

  if (!userId) {
    return { success: false, error: '[身份验证失败] 无法获取用户身份，请重新登录' };
  }

  try {
    event._userId = userId;

    switch (event.action) {
      case 'monthlySummary':   return await doMonthlySummary(event);
      case 'categoryBreakdown': return await doCategoryBreakdown(event);
      case 'budgetExecution':  return await doBudgetExecution(event);
      default:                 return fail(`[统计服务] 不支持的操作: ${event.action}`);
    }
  } catch (err) {
    console.error(`[statsService.${event.action}] 异常:`, err);
    return fail(`[服务器错误] ${err.message || '未知错误'}`);
  }
};
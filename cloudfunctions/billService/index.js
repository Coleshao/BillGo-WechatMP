/**
 * billService 云函数
 * 功能：消费账单（consumption）的增删改查
 * 金额约定：前端传"元"，内部转"分"存储，返回"元"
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

/** 元 → 分 */
function yuanToCent(yuan) {
  const num = Number(yuan);
  if (isNaN(num)) return null;
  return Math.round(num * 100);
}

/** 分 → 元（保留两位小数） */
function centToYuan(cent) {
  return (cent / 100).toFixed(2);
}

/**
 * 新增账单
 */
async function doAdd(event) {
  const { amount, type, categoryId, date, note } = event;
  const userId = event._userId;

  // === 校验 ===
  if (!amount || amount <= 0) {
    return fail('[录入失败] 金额必须大于0');
  }
  const amountCent = yuanToCent(amount);
  if (amountCent === null) {
    return fail('[录入失败] 金额格式不正确，请输入数字');
  }

  if (!['income', 'expense'].includes(type)) {
    return fail('[录入失败] 收支类型无效，请选择收入或支出');
  }

  if (!categoryId) {
    return fail('[录入失败] 请选择记账类目');
  }

  // 验证类目是否存在
  const catCheck = await db.collection('categories')
    .where({ _id: categoryId, userId, isDeleted: false })
    .get();
  if (catCheck.data.length === 0) {
    return fail('[录入失败] 所选类目不存在或已删除，请重新选择');
  }

  // 校验日期
  let recordDate;
  if (date) {
    recordDate = new Date(date);
    if (isNaN(recordDate.getTime())) {
      return fail('[录入失败] 日期格式不正确');
    }
    // 不允许未来日期
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    if (recordDate.getTime() > today.getTime()) {
      return fail('[录入失败] 记账日期不能是未来日期');
    }
  } else {
    recordDate = new Date();
  }

  // 备注截断
  const finalNote = note ? String(note).slice(0, 200) : '';

  const result = await db.collection('consumption').add({
    data: {
      userId,
      amount: amountCent,
      type,
      categoryId,
      date: recordDate,
      note: finalNote,
      source: 'manual',
      images: [],
      createTime: db.serverDate(),
      updateTime: db.serverDate(),
    },
  });

  return success({
    _id: result._id,
    amount: centToYuan(amountCent),
    message: '账单添加成功',
  });
}

/**
 * 修改账单
 */
async function doUpdate(event) {
  const { id, amount, type, categoryId, date, note } = event;
  const userId = event._userId;

  if (!id) {
    return fail('[修改失败] 缺少账单ID');
  }

  // 检查账单存在且属于当前用户
  const bill = await db.collection('consumption').doc(id).get();
  if (!bill.data || bill.data.userId !== userId) {
    return fail('[修改失败] 账单不存在或无权限修改');
  }

  const updateData = {};

  if (amount !== undefined) {
    if (amount <= 0) return fail('[修改失败] 金额必须大于0');
    const amountCent = yuanToCent(amount);
    if (amountCent === null) return fail('[修改失败] 金额格式不正确');
    updateData.amount = amountCent;
  }

  if (type !== undefined) {
    if (!['income', 'expense'].includes(type)) {
      return fail('[修改失败] 收支类型无效');
    }
    updateData.type = type;
  }

  if (categoryId !== undefined) {
    const catCheck = await db.collection('categories')
      .where({ _id: categoryId, userId, isDeleted: false })
      .get();
    if (catCheck.data.length === 0) {
      return fail('[修改失败] 所选类目不存在或已删除');
    }
    updateData.categoryId = categoryId;
  }

  if (date !== undefined) {
    const d = new Date(date);
    if (isNaN(d.getTime())) return fail('[修改失败] 日期格式不正确');
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    if (d.getTime() > today.getTime()) return fail('[修改失败] 日期不能是未来');
    updateData.date = d;
  }

  if (note !== undefined) {
    updateData.note = String(note).slice(0, 200);
  }

  if (Object.keys(updateData).length === 0) {
    return fail('[修改失败] 没有需要修改的字段');
  }

  updateData.updateTime = db.serverDate();
  await db.collection('consumption').doc(id).update({ data: updateData });

  return success({ message: '账单修改成功' });
}

/**
 * 删除账单
 */
async function doDelete(event) {
  const { id } = event;
  const userId = event._userId;

  if (!id) {
    return fail('[删除失败] 缺少账单ID');
  }

  const bill = await db.collection('consumption').doc(id).get();
  if (!bill.data || bill.data.userId !== userId) {
    return fail('[删除失败] 账单不存在或无权限删除');
  }

  await db.collection('consumption').doc(id).remove();
  return success({ message: '账单已删除' });
}

/**
 * 查询账单列表（分页 + 筛选）
 */
async function doList(event) {
  const userId = event._userId;
  const { type, categoryId, startDate, endDate, pageSize = 20, pageNum = 1 } = event;

  const query = { userId };

  if (type && ['income', 'expense'].includes(type)) {
    query.type = type;
  }

  if (categoryId) {
    query.categoryId = categoryId;
  }

  // 日期范围筛选
  if (startDate || endDate) {
    const conditions = [];
    if (startDate) conditions.push(_.gte(new Date(startDate)));
    if (endDate) conditions.push(_.lte(new Date(endDate + 'T23:59:59.999Z')));
    query.date = _.and(conditions);
  }

  // 先统计总数
  const totalResult = await db.collection('consumption').where(query).count();
  const total = totalResult.total;

  // 分页查询
  const skip = (pageNum - 1) * pageSize;
  const listResult = await db.collection('consumption')
    .where(query)
    .orderBy('date', 'desc')
    .orderBy('createTime', 'desc')
    .skip(skip)
    .limit(pageSize)
    .get();

  // 字段转换：amount 分→元
  const list = listResult.data.map(item => ({
    ...item,
    amount: centToYuan(item.amount),
  }));

  return success({
    list,
    total,
    pageSize,
    pageNum,
    hasMore: skip + list.length < total,
  });
}

/**
 * 查询单条账单
 */
async function doGet(event) {
  const { id } = event;
  const userId = event._userId;

  if (!id) {
    return fail('[查询失败] 缺少账单ID');
  }

  const bill = await db.collection('consumption').doc(id).get();
  if (!bill.data || bill.data.userId !== userId) {
    return fail('[查询失败] 账单不存在或无权限查看');
  }

  return success({
    ...bill.data,
    amount: centToYuan(bill.data.amount),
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
      case 'add':    return await doAdd(event);
      case 'update': return await doUpdate(event);
      case 'delete': return await doDelete(event);
      case 'get':    return await doGet(event);
      case 'list':   return await doList(event);
      default:       return fail(`[账单服务] 不支持的操作: ${event.action}`);
    }
  } catch (err) {
    console.error(`[billService.${event.action}] 异常:`, err);
    return fail(`[服务器错误] ${err.message || '未知错误'}`);
  }
};
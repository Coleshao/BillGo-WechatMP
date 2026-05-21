/**
 * categoryService 云函数
 * 功能：消费类目的增删改查
 * 约定：删除为软删除（isDeleted=true），有账单关联的类目不可删除
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

function success(data) {
  return { success: true, data };
}

function fail(error) {
  return { success: false, error };
}

/**
 * 新增类目
 */
async function doAdd(event) {
  const { name, icon, type, parentId } = event;
  const userId = event._userId;

  // 校验参数
  if (!name || name.trim().length === 0) {
    return fail('[新增类目失败] 类目名称不能为空');
  }
  if (name.length > 10) {
    return fail('[新增类目失败] 类目名称不能超过10个字');
  }
  if (!icon) {
    return fail('[新增类目失败] 请选择类目标识');
  }
  if (!['income', 'expense'].includes(type)) {
    return fail('[新增类目失败] 类目类型无效');
  }

  // 检查同名类目是否已存在
  const existing = await db.collection('categories')
    .where({
      userId,
      name: name.trim(),
      type,
      parentId: parentId || null,
      isDeleted: false,
    })
    .get();

  if (existing.data.length > 0) {
    return fail(`[新增类目失败] "${name}" 类目已存在，请勿重复添加`);
  }

  // 获取当前最大排序序号
  const maxOrder = await db.collection('categories')
    .where({ userId, type, parentId: parentId || null })
    .orderBy('order', 'desc')
    .limit(1)
    .get();

  const newOrder = maxOrder.data.length > 0 ? maxOrder.data[0].order + 1 : 0;

  const result = await db.collection('categories').add({
    data: {
      userId,
      name: name.trim(),
      icon,
      type,
      parentId: parentId || null,
      isSystem: false,
      order: newOrder,
      isDeleted: false,
      createTime: db.serverDate(),
    },
  });

  return success({ _id: result._id, message: `"${name}" 类目创建成功` });
}

/**
 * 修改类目
 */
async function doUpdate(event) {
  const { id, name, icon, order } = event;
  const userId = event._userId;

  if (!id) {
    return fail('[修改类目失败] 缺少类目ID');
  }

  // 检查类目是否存在
  const cat = await db.collection('categories').doc(id).get();
  if (!cat.data || cat.data.userId !== userId) {
    return fail('[修改类目失败] 类目不存在或无权限修改');
  }

  const updateData = {};
  if (name !== undefined) {
    if (name.trim().length === 0) {
      return fail('[修改类目失败] 类目名称不能为空');
    }
    if (name.length > 10) {
      return fail('[修改类目失败] 类目名称不能超过10个字');
    }
    updateData.name = name.trim();
  }
  if (icon !== undefined) updateData.icon = icon;
  if (order !== undefined) updateData.order = order;

  if (Object.keys(updateData).length === 0) {
    return fail('[修改类目失败] 没有需要修改的字段');
  }

  await db.collection('categories').doc(id).update({ data: updateData });
  return success({ message: '类目修改成功' });
}

/**
 * 删除类目（软删除）
 * 前置检查：该类目下是否有账单记录
 */
async function doDelete(event) {
  const { id } = event;
  const userId = event._userId;

  if (!id) {
    return fail('[删除类目失败] 缺少类目ID');
  }

  // 检查类目是否存在
  const cat = await db.collection('categories').doc(id).get();
  if (!cat.data || cat.data.userId !== userId) {
    return fail('[删除类目失败] 类目不存在或无权限删除');
  }

  // 检查该类目（含二级类目）下是否有账单记录
  // 查询条件：categoryId == id 或 categoryId 属于该一级类目的二级类目
  const subCategories = await db.collection('categories')
    .where({ parentId: id, isDeleted: false })
    .get();

  const targetIds = [id, ...subCategories.data.map(c => c._id)];

  const billCount = await db.collection('consumption')
    .where({ userId, categoryId: db.command.in(targetIds) })
    .count();

  if (billCount.total > 0) {
    return fail(`[删除类目失败] "${cat.data.name}" 类目下有 ${billCount.total} 条账单记录，请先迁移或修改这些账单的类目后再删除`);
  }

  // 软删除：标记该类目及其所有二级类目
  await db.collection('categories').doc(id).update({
    data: { isDeleted: true },
  });

  // 如果有二级类目，也一并软删除
  if (subCategories.data.length > 0) {
    const subIds = subCategories.data.map(c => c._id);
    const batch = db.collection('categories');
    for (const sid of subIds) {
      await batch.doc(sid).update({ data: { isDeleted: true } });
    }
  }

  return success({ message: `"${cat.data.name}" 类目已删除` });
}

/**
 * 获取类目列表
 */
async function doList(event) {
  const userId = event._userId;
  const { type, showDeleted } = event;

  // 构建查询条件
  const query = { userId, isDeleted: showDeleted ? undefined : false };
  if (type && ['income', 'expense'].includes(type)) {
    query.type = type;
  }

  let categories = await db.collection('categories')
    .where(query)
    .orderBy('order', 'asc')
    .get();

  // 构建树形结构
  const tree = [];
  const map = {};

  for (const cat of categories.data) {
    map[cat._id] = { ...cat, children: [] };
  }

  for (const cat of categories.data) {
    if (cat.parentId && map[cat.parentId]) {
      map[cat.parentId].children.push(map[cat._id]);
    } else if (!cat.parentId) {
      tree.push(map[cat._id]);
    }
  }

  return success({ list: tree, flat: categories.data });
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const userId = wxContext.OPENID;

  if (!userId) {
    return { success: false, error: '[身份验证失败] 无法获取用户身份，请重新登录' };
  }

  try {
    // 注入 userId 到 event，避免每个函数重复获取
    event._userId = userId;

    switch (event.action) {
      case 'add':    return await doAdd(event);
      case 'update': return await doUpdate(event);
      case 'delete': return await doDelete(event);
      case 'list':   return await doList(event);
      default:       return fail(`[类别服务] 不支持的操作: ${event.action}`);
    }
  } catch (err) {
    console.error(`[categoryService.${event.action}] 异常:`, err);
    return fail(`[服务器错误] ${err.message || '未知错误'}`);
  }
};
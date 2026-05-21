/**
 * userService 云函数
 * 保存/获取用户微信资料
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
 * 保存/更新用户资料（upsert）
 */
async function doSaveProfile(event) {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  if (!openid) {
    return fail('[授权失败] 无法获取用户身份');
  }

  const { nickname, avatarUrl } = event;

  if (!nickname || !avatarUrl) {
    return fail('[授权失败] 头像和昵称不能为空');
  }

  // 查询是否已有记录
  const existing = await db.collection('users')
    .where({ _openid: openid })
    .get();

  const now = db.serverDate();

  if (existing.data.length > 0) {
    // 更新
    await db.collection('users').doc(existing.data[0]._id).update({
      data: { nickname, avatarUrl, updateTime: now },
    });
    return success({
      _id: existing.data[0]._id,
      nickname,
      avatarUrl,
      message: '用户信息已更新',
    });
  }

  // 新增
  const result = await db.collection('users').add({
    data: {
      _openid: openid,
      nickname,
      avatarUrl,
      createTime: now,
      updateTime: now,
    },
  });

  return success({
    _id: result._id,
    nickname,
    avatarUrl,
    message: '授权成功',
  });
}

/**
 * 获取当前用户资料
 */
async function doGetProfile(event) {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  if (!openid) {
    return fail('[查询失败] 无法获取用户身份');
  }

  const result = await db.collection('users')
    .where({ _openid: openid })
    .get();

  if (result.data.length === 0) {
    return success(null);
  }

  return success(result.data[0]);
}

exports.main = async (event, context) => {
  try {
    switch (event.action) {
      case 'saveProfile': return await doSaveProfile(event);
      case 'getProfile':  return await doGetProfile(event);
      default:            return fail(`[用户服务] 不支持的操作: ${event.action}`);
    }
  } catch (err) {
    const msg = err.message || err.errMsg || '未知错误';
    // 数据库集合不存在 — 引导用户创建
    if (msg.includes('DATABASE_COLLECTION_NOT_EXIST') || msg.includes('-502005')) {
      return fail('[数据库配置] "users" 集合不存在，请在云开发控制台 → 数据库中创建名为 "users" 的集合');
    }
    console.error(`[userService.${event.action}] 异常:`, err);
    return fail(`[服务器错误] ${msg}`);
  }
};
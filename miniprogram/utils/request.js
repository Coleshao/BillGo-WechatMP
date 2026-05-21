/**
 * utils/request.js
 * 云函数调用统一封装（三层报错机制）
 */
async function callFunction(name, data = {}) {
  try {
    const res = await wx.cloud.callFunction({ name, data });
    return res.result;
  } catch (err) {
    const msg = err.errMsg || err.message || '未知错误';

    // 第3层：系统级错误 -> 友好中文提示
    if (msg.includes('timeout')) {
      return { success: false, error: '[网络超时] 请求超时，请检查网络后重试' };
    }
    if (msg.includes('not found') || msg.includes('FunctionName')) {
      return { success: false, error: `[服务未部署] 云函数 "${name}" 未部署，请在微信开发者工具中右键上传` };
    }
    if (msg.includes('cloud init')) {
      return { success: false, error: '[云开发未初始化] 请在 app.js 中配置环境ID' };
    }

    console.error(`[${name}] 调用失败:`, msg);
    return { success: false, error: `[服务异常] ${msg}` };
  }
}

module.exports = { callFunction };
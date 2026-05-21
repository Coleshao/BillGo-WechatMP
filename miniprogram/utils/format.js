/**
 * utils/format.js
 * 金额/日期/数字格式化
 */

/** 分 → 元（保留两位小数） */
function centToYuan(cent) {
  return (cent / 100).toFixed(2);
}

/** 元 → 分 */
function yuanToCent(yuan) {
  return Math.round(Number(yuan) * 100);
}

/** 金额展示：¥ 12.50 */
function formatMoney(yuan) {
  return `¥${Number(yuan).toFixed(2)}`;
}

/** Date → "YYYY年MM月DD日" */
function formatDate(date) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}年${m}月${day}日`;
}

/** Date → "YYYY-MM-DD"（用于云函数传参） */
function toDateString(date) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Date → "M月D日" */
function formatShortDate(date) {
  const d = new Date(date);
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return `${m}月${day}日`;
}

/** 获取本月第一天 "YYYY-MM-DD" */
function getMonthStart() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

/** 获取本月最后一天 "YYYY-MM-DD" */
function getMonthEnd() {
  const d = new Date();
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${lastDay}`;
}

module.exports = {
  centToYuan,
  yuanToCent,
  formatMoney,
  formatDate,
  toDateString,
  formatShortDate,
  getMonthStart,
  getMonthEnd,
};
// utils/chart.js - 轻量 Canvas 图表（替代 1MB ECharts）
const PI = Math.PI;
const COLORS = ['#4CAF50', '#8BC34A', '#CDDC39', '#FFC107', '#FF9800', '#FF5722', '#795548', '#9E9E9E', '#607D8B', '#2196F3', '#00BCD4', '#E91E63'];

/**
 * 在指定 canvas 上绘制月度收支柱状图
 * @param {Object} ctx - canvas 绑定的组件实例 (this)
 * @param {String} canvasId
 * @param {Number} width - canvas 逻辑宽度
 * @param {Number} height - canvas 逻辑高度
 * @param {Object} data - { income: Number, expense: Number }
 */
function drawBarChart(component, canvasId, width, height, data) {
  const ctx = wx.createCanvasContext(canvasId, component);
  const pad = { top: 30, right: 30, bottom: 50, left: 50 };
  const chartW = width - pad.left - pad.right;
  const chartH = height - pad.top - pad.bottom;

  const income = data.income || 0;
  const expense = data.expense || 0;
  const maxVal = Math.max(income, expense, 1);
  const barW = chartW * 0.3;
  const gap = chartW * 0.1;
  const centerX = pad.left + chartW / 2;

  // 坐标轴
  ctx.setLineWidth(1);
  ctx.setStrokeStyle('#e0e0e0');
  ctx.beginPath();
  ctx.moveTo(pad.left, pad.top);
  ctx.lineTo(pad.left, pad.top + chartH);
  ctx.lineTo(pad.left + chartW, pad.top + chartH);
  ctx.stroke();

  // 网格线
  for (let i = 1; i <= 4; i++) {
    const y = pad.top + chartH * (1 - i / 4);
    ctx.setStrokeStyle('#f0f0f0');
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(pad.left + chartW, y);
    ctx.stroke();
    // Y 轴标签
    ctx.setFillStyle('#999');
    ctx.setFontSize(10);
    ctx.setTextAlign('right');
    ctx.fillText('¥' + ((maxVal / 4) * i).toFixed(0), pad.left - 5, y + 3);
  }

  // 收入柱
  const incomeH = (income / maxVal) * chartH;
  const incomeX = centerX - barW - gap / 2;
  const incomeY = pad.top + chartH - incomeH;
  ctx.setFillStyle('#4CAF50');
  ctx.fillRect(incomeX, incomeY, barW, incomeH);
  // 收入值
  ctx.setFillStyle('#333');
  ctx.setFontSize(12);
  ctx.setTextAlign('center');
  ctx.fillText('¥' + income.toFixed(0), incomeX + barW / 2, incomeY - 5);

  // 支出柱
  const expenseH = (expense / maxVal) * chartH;
  const expenseX = centerX + gap / 2;
  const expenseY = pad.top + chartH - expenseH;
  ctx.setFillStyle('#DC2626');
  ctx.fillRect(expenseX, expenseY, barW, expenseH);
  // 支出值
  ctx.setFillStyle('#333');
  ctx.fillText('¥' + expense.toFixed(0), expenseX + barW / 2, expenseY - 5);

  // 图例
  const legendY = height - 15;
  ctx.setFillStyle('#4CAF50');
  ctx.fillRect(pad.left + 10, legendY - 6, 12, 12);
  ctx.setFillStyle('#333');
  ctx.setTextAlign('left');
  ctx.setFontSize(11);
  ctx.fillText('收入', pad.left + 28, legendY + 4);

  ctx.setFillStyle('#DC2626');
  ctx.fillRect(pad.left + 70, legendY - 6, 12, 12);
  ctx.setFillStyle('#333');
  ctx.fillText('支出', pad.left + 88, legendY + 4);

  ctx.draw();
}

/**
 * 在指定 canvas 上绘制类目支出饼图
 * @param {Object} component - canvas 绑定的组件实例 (this)
 * @param {String} canvasId
 * @param {Number} width
 * @param {Number} height
 * @param {Array} data - [{ name, value }]
 */
function drawPieChart(component, canvasId, width, height, data) {
  const ctx = wx.createCanvasContext(canvasId, component);

  if (!data || data.length === 0) {
    ctx.setFillStyle('#999');
    ctx.setFontSize(14);
    ctx.setTextAlign('center');
    ctx.fillText('暂无数据', width / 2, height / 2);
    ctx.draw();
    return;
  }

  const total = data.reduce((s, d) => s + d.value, 0);
  const cx = width * 0.35;
  const cy = height * 0.42;
  const radius = Math.min(cx, cy) - 20;

  // 绘制饼图
  let startAngle = -PI / 2;
  for (let i = 0; i < data.length; i++) {
    const sliceAngle = (data[i].value / total) * 2 * PI;
    const endAngle = startAngle + sliceAngle;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, startAngle, endAngle);
    ctx.closePath();
    ctx.setFillStyle(COLORS[i % COLORS.length]);
    ctx.fill();

    // 百分比标签
    const pct = ((data[i].value / total) * 100).toFixed(1);
    if (parseFloat(pct) >= 5) {
      const midAngle = startAngle + sliceAngle / 2;
      const labelR = radius * 0.65;
      const lx = cx + Math.cos(midAngle) * labelR;
      const ly = cy + Math.sin(midAngle) * labelR;
      ctx.setFillStyle('#fff');
      ctx.setFontSize(10);
      ctx.setTextAlign('center');
      ctx.fillText(pct + '%', lx, ly + 3);
    }

    startAngle = endAngle;
  }

  // 图例（右侧列表）
  const legendX = width * 0.62;
  let legendY = 20;
  const lineHeight = 22;
  const maxLegendItems = Math.min(data.length, Math.floor((height - 20) / lineHeight));

  ctx.setFontSize(11);
  for (let i = 0; i < maxLegendItems; i++) {
    const y = legendY + i * lineHeight;
    ctx.setFillStyle(COLORS[i % COLORS.length]);
    ctx.fillRect(legendX, y, 10, 10);
    ctx.setFillStyle('#333');
    ctx.setTextAlign('left');
    const name = data[i].name.length > 5 ? data[i].name.slice(0, 5) + '..' : data[i].name;
    const pct = ((data[i].value / total) * 100).toFixed(1);
    ctx.fillText(name + ' ' + pct + '%', legendX + 15, y + 9);
  }

  ctx.draw();
}

/**
 * 绘制12个月收支分组柱状图
 */
function drawGroupedBarChart(component, canvasId, width, height, data) {
  const ctx = wx.createCanvasContext(canvasId, component);
  const pad = { top: 30, right: 20, bottom: 45, left: 56 };
  const chartW = width - pad.left - pad.right;
  const chartH = height - pad.top - pad.bottom;

  if (!data || data.length === 0) {
    ctx.setFillStyle('#999');
    ctx.setFontSize(14);
    ctx.setTextAlign('center');
    ctx.fillText('暂无数据', width / 2, height / 2);
    ctx.draw();
    return;
  }

  const maxVal = Math.max(...data.flatMap(d => [d.income, d.expense]), 1);
  const niceMax = Math.ceil(maxVal / 1000) * 1000 || 1000;
  const groupCount = data.length;
  const groupW = chartW / groupCount;
  const barW = Math.min(groupW * 0.28, 16);
  const gap = Math.min(groupW * 0.06, 4);

  // 网格线 & Y轴标签
  ctx.setFontSize(10);
  for (let i = 0; i <= 4; i++) {
    const y = pad.top + chartH * (1 - i / 4);
    ctx.setStrokeStyle('#F0F0F0');
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(pad.left + chartW, y);
    ctx.stroke();
    ctx.setFillStyle('#999');
    ctx.setTextAlign('right');
    ctx.fillText('¥' + ((niceMax / 4) * i).toFixed(0), pad.left - 6, y + 3);
  }

  // 坐标轴
  ctx.setStrokeStyle('#E0E0E0');
  ctx.setLineWidth(1);
  ctx.beginPath();
  ctx.moveTo(pad.left, pad.top);
  ctx.lineTo(pad.left, pad.top + chartH);
  ctx.lineTo(pad.left + chartW, pad.top + chartH);
  ctx.stroke();

  ctx.setFontSize(10);
  ctx.setTextAlign('center');

  for (let i = 0; i < groupCount; i++) {
    const d = data[i];
    const cx = pad.left + groupW * (i + 0.5);

    const incomeH = (d.income / niceMax) * chartH;
    const incomeX = cx - barW - gap / 2;
    const incomeY = pad.top + chartH - incomeH;
    ctx.setFillStyle('#4CAF50');
    ctx.fillRect(incomeX, incomeY, barW, Math.max(incomeH, 0));

    const expenseH = (d.expense / niceMax) * chartH;
    const expenseX = cx + gap / 2;
    const expenseY = pad.top + chartH - expenseH;
    ctx.setFillStyle('#EF4444');
    ctx.fillRect(expenseX, expenseY, barW, Math.max(expenseH, 0));

    ctx.setFillStyle('#666');
    ctx.fillText(d.month + '月', cx, pad.top + chartH + 16);
  }

  const legendY = height - 6;
  ctx.setFillStyle('#4CAF50');
  ctx.fillRect(pad.left + 20, legendY - 6, 10, 10);
  ctx.setFillStyle('#333');
  ctx.setFontSize(11);
  ctx.setTextAlign('left');
  ctx.fillText('收入', pad.left + 36, legendY + 4);

  ctx.setFillStyle('#EF4444');
  ctx.fillRect(pad.left + 80, legendY - 6, 10, 10);
  ctx.setFillStyle('#333');
  ctx.fillText('支出', pad.left + 96, legendY + 4);

  ctx.draw();
}

/**
 * 绘制12个月结余柱状图
 */
function drawBalanceChart(component, canvasId, width, height, data) {
  const ctx = wx.createCanvasContext(canvasId, component);
  const pad = { top: 30, right: 20, bottom: 45, left: 56 };
  const chartW = width - pad.left - pad.right;
  const chartH = height - pad.top - pad.bottom;

  if (!data || data.length === 0) {
    ctx.setFillStyle('#999');
    ctx.setFontSize(14);
    ctx.setTextAlign('center');
    ctx.fillText('暂无数据', width / 2, height / 2);
    ctx.draw();
    return;
  }

  const maxAbs = Math.max(...data.map(d => Math.abs(d.balance)), 1);
  const niceMax = Math.ceil(maxAbs / 500) * 500 || 1000;
  const groupCount = data.length;
  const groupW = chartW / groupCount;
  const barW = Math.min(groupW * 0.5, 24);
  const zeroY = pad.top + chartH / 2;

  // 网格线 & Y轴标签
  ctx.setFontSize(10);
  for (let i = -2; i <= 2; i++) {
    const y = zeroY + (chartH / 2) * (i / 2);
    ctx.setStrokeStyle('#F0F0F0');
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(pad.left + chartW, y);
    ctx.stroke();
    ctx.setFillStyle('#999');
    ctx.setTextAlign('right');
    ctx.fillText('¥' + ((niceMax / 2) * Math.abs(i)).toFixed(0), pad.left - 6, y + 3);
  }

  // 坐标轴 + 零轴
  ctx.setStrokeStyle('#E0E0E0');
  ctx.setLineWidth(1);
  ctx.beginPath();
  ctx.moveTo(pad.left, pad.top);
  ctx.lineTo(pad.left, pad.top + chartH);
  ctx.lineTo(pad.left + chartW, pad.top + chartH);
  ctx.stroke();
  ctx.setStrokeStyle('#CCC');
  ctx.beginPath();
  ctx.moveTo(pad.left, zeroY);
  ctx.lineTo(pad.left + chartW, zeroY);
  ctx.stroke();

  ctx.setFontSize(10);
  ctx.setTextAlign('center');

  for (let i = 0; i < groupCount; i++) {
    const d = data[i];
    const cx = pad.left + groupW * (i + 0.5);
    const barH = (Math.abs(d.balance) / niceMax) * (chartH / 2);
    const barX = cx - barW / 2;

    if (d.balance >= 0) {
      ctx.setFillStyle('#4CAF50');
      ctx.fillRect(barX, zeroY - barH, barW, barH);
    } else {
      ctx.setFillStyle('#EF4444');
      ctx.fillRect(barX, zeroY, barW, barH);
    }

    ctx.setFillStyle('#666');
    ctx.fillText(d.month + '月', cx, pad.top + chartH + 16);
  }

  const legendY = height - 6;
  ctx.setFillStyle('#4CAF50');
  ctx.fillRect(pad.left + 20, legendY - 6, 10, 10);
  ctx.setFillStyle('#333');
  ctx.setFontSize(11);
  ctx.setTextAlign('left');
  ctx.fillText('结余（正）', pad.left + 36, legendY + 4);
  ctx.setFillStyle('#EF4444');
  ctx.fillRect(pad.left + 110, legendY - 6, 10, 10);
  ctx.setFillStyle('#333');
  ctx.fillText('结余（负）', pad.left + 126, legendY + 4);

  ctx.draw();
}

module.exports = { drawBarChart, drawPieChart, drawGroupedBarChart, drawBalanceChart };
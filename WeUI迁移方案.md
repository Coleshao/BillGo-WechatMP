# BillGo 交互风格迁移：从 Notion 绿 → WeUI

## Context

当前小程序使用自定义 "Notion 风格，浅绿色主色调" UI（#4CAF50 绿、#E8F5E9 浅绿、#F7F7F5 背景、#37352F 文字、#787774 辅文字、#E9E9E7 边框）。整体观感偏"小清新笔记 app"，与微信原生体验割裂。

目标：迁移至 WeUI（微信官方 UI 库 weui-miniprogram），让 app 视觉和交互与微信生态一致。WeUI 没有 card/chart/tab 组件，这些部分保留自定义 CSS 但配色跟随 WeUI 规范。

## Step 1: 安装 WeUI + 项目配置

1. 在 `miniprogram/` 下创建 `package.json`：
   ```json
   { "dependencies": { "weui-miniprogram": "^1.5.6" } }
   ```
2. 运行 `npm install`
3. 微信开发者工具 → 工具 → 构建 npm（生成 `miniprogram_npm/weui-miniprogram/`）
4. `project.config.json` 确认 `"packNpmManually": false, "packNpmRelationList": []`（已如此）
5. `app.json` 全局注册常用组件：
   ```json
   "usingComponents": {
     "mp-cell": "weui-miniprogram/cell/cell",
     "mp-cells": "weui-miniprogram/cells/cells",
     "mp-dialog": "weui-miniprogram/dialog/dialog",
     "mp-half-screen-dialog": "weui-miniprogram/half-screen-dialog/half-screen-dialog",
     "mp-actionsheet": "weui-miniprogram/actionsheet/actionsheet",
     "mp-slideview": "weui-miniprogram/slideview/slideview",
     "mp-grids": "weui-miniprogram/grids/grids",
     "mp-grid": "weui-miniprogram/grid/grid",
     "mp-loading": "weui-miniprogram/loading/loading",
     "mp-toptips": "weui-miniprogram/toptips/toptips",
     "mp-icon": "weui-miniprogram/icon/icon",
     "mp-badge": "weui-miniprogram/badge/badge"
   }
   ```

## Step 2: 全局样式替换 (`app.wxss`)

**删除全部**现有 Notion 风格代码，替换为 WeUI 基础：

```css
/* app.wxss — WeUI 风格 */
page {
  --primary: #07C160;        /* WeUI 微信绿 */
  --primary-light: #E8F8EE;
  --bg-page: #EDEDED;        /* WeUI 页面背景 */
  --bg-card: #FFFFFF;
  --text-primary: #000000;   /* WeUI 主文字 */
  --text-secondary: #999999; /* WeUI 辅文字 */
  --text-link: #576B95;      /* WeUI 链接色 */
  --border: #E5E5E5;         /* WeUI 边框 */
  --danger: #FA5151;         /* WeUI 红色/警告 */

  background-color: var(--bg-page);
  color: var(--text-primary);
  font-family: -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif;
  line-height: 1.6;
}

/* 保留：容器、flex 工具类、间距工具类（改颜色变量引用） */
/* 删除：所有 .btn-*、.card-*、.text-green、.divider 等 Notion 色系 */

/* WeUI 按钮辅助 */
.weui-btn-area { margin: 24rpx 32rpx; }

/* 自定义 card（WeUI 无此组件） */
.stats-card {
  background: var(--bg-card);
  border-radius: 12rpx;
  padding: 24rpx;
  margin: 12rpx 0;
}
.stats-card-green {
  background: var(--primary-light);
  border: 1px solid var(--primary);
}
```

核心颜色映射：

| Notion | WeUI | 用途 |
|--------|------|------|
| #4CAF50 | #07C160 | 主色/按钮/链接 |
| #E8F5E9 | #E8F8EE | 浅绿背景 |
| #F7F7F5 | #EDEDED | 页面底色 |
| #FFFFFF | #FFFFFF | 卡片/cell 底色 |
| #37352F | #000000 | 主文字 |
| #787774 | #999999 | 辅文字 |
| #E9E9E7 | #E5E5E5 | 边框/分割线 |
| #DC2626 | #FA5151 | 警告/红色 |

## Step 3: 各页面迁移详情

### 3.1 mine（我的） — 变化最大

**WXML：**
- 用户卡片：保留自定义 layout（WeUI 无 card），颜色改 CSS 变量
- 数据统计行：保留自定义，颜色改 CSS 变量
- 菜单列表：`<view class="menu-list">` → `<mp-cells>` + `<mp-cell>`
  ```xml
  <mp-cells>
    <mp-cell title="支出类目管理" link>
      <text slot="icon" style="font-size:36rpx">📂</text>
    </mp-cell>
    <mp-cell title="收入类目管理" link>
      <text slot="icon" style="font-size:36rpx">💰</text>
    </mp-cell>
  </mp-cells>
  ```
- 退出登录按钮：改用 WeUI 按钮 `class="weui-btn weui-btn_default"`
- 授权底部弹层：自定义 `auth-overlay` → `<mp-half-screen-dialog>`
  ```xml
  <mp-half-screen-dialog
    show="{{showAuthSheet}}"
    title="微信授权登录"
    subtitle="授权后可使用完整功能，数据仅您可见"
    bindclose="onAuthClose"
  >
    <!-- 内容 slot：头像按钮 + 昵称输入 + 确认按钮 -->
  </mp-half-screen-dialog>
  ```

**JS 变化：**
- 新增 `onAuthClose()` 方法（mp-half-screen-dialog 的 close 事件）
- `preventTouchMove` 可删除（mp-half-screen-dialog 自带防穿透）

**WXSS：**
- 删除 `.auth-overlay`、`.auth-sheet`、`@keyframes slideUp`（mp-half-screen-dialog 自带）
- 删除 `.menu-list`、`.menu-item`（mp-cells/cell 自带样式）
- 保留 `.user-card`、`.stats-row`，颜色改 CSS 变量

### 3.2 record（记账）

**WXML：**
- 类型切换：保留自定义（WeUI 无 segmented control），颜色改 CSS 变量
- 金额输入：保留自定义（WeUI 无金额组件），颜色改 CSS 变量
- 类目网格：保留自定义 grid layout（因为需要 emoji 图标 + selected 态 + "管理类目"特殊项），仅颜色改 CSS 变量
- 日期选择：保留 `<picker mode="date">`，外观微调（背景改 `var(--bg-card)`）
- 备注输入：保留 `<input>`，颜色改 CSS 变量
- 提交按钮：`submit-btn` → `class="weui-btn weui-btn_primary"`

**WXSS：**
- 删除 `.submit-btn` / `.submit-btn-disabled`，改用 WeUI 按钮
- 类型切换颜色改 CSS 变量：`#E8F5E9` → `var(--primary-light)`，`#4CAF50` → `var(--primary)`
- 类目 grid 颜色改 CSS 变量

### 3.3 statistics（统计）

**WXML：**
- 分析 tabs：保留自定义（WeUI 无 segmented control），颜色改 CSS 变量
- 年度概览卡片：保留自定义 stats-card，颜色改 CSS 变量
- Canvas 图表：保留自定义（WeUI 无 chart），容器颜色改 CSS 变量
- 月份导航：保留自定义，颜色改 CSS 变量（`#4CAF50` → `var(--primary)`）
- 类目排行列表：自定义 list → `<mp-cells>` + `<mp-cell>`
  ```xml
  <mp-cells>
    <mp-cell title="{{item.name}}" value="¥{{item.amountDisplay}}" data-categoryId="{{item.id}}" bindtap="drillDownToDetail">
      <text slot="icon">{{item.icon}}</text>
    </mp-cell>
  </mp-cells>
  ```
- 父类目 tabs：保留自定义 scroll-view tabs，颜色改 CSS 变量
- 月度数据表格：保留自定义，颜色改 CSS 变量

**WXSS：**
- 删除 `.category-rank` / `.category-rank-item`（mp-cells 自带）
- 分析 tabs 颜色改 CSS 变量
- 所有 `#4CAF50` → `var(--primary)`，`#787774` → `var(--text-secondary)` 等

### 3.4 record-detail（账单明细）

**WXML：**
- 列表项：自定义 detail-item → `<mp-slideview>` + `<mp-cell>`
  ```xml
  <mp-slideview buttons="{{slideButtons}}" data-id="{{item._id}}" bindclick="onSlideClick">
    <mp-cell title="{{item.categoryName}}" value="{{item.type === 'income' ? '+' : '-'}}¥{{item.amount}}">
      <text slot="icon">{{item.categoryIcon}}</text>
      <view slot="footer">
        <text style="font-size:22rpx;color:var(--text-secondary)">{{item.dateDisplay}}</text>
      </view>
    </mp-cell>
  </mp-slideview>
  ```
  `slideButtons` 在 JS 中定义：
  ```js
  slideButtons: [
    { text: '编辑', className: 'weui-slideview-btn-default' },
    { text: '删除', className: 'weui-slideview-btn-warn' }
  ]
  ```

**JS 变化：**
- 新增 `onSlideClick(e)` — 根据 button index 判断编辑/删除
- 删除 `editRecord` / `deleteRecord` 单独按钮方法（合并到 slide handler）

**WXSS：**
- 删除 `.detail-item`、`.item-left`、`.item-right`、`.item-actions`、`.action-edit`、`.action-delete`（mp-slideview + mp-cell 自带）
- 保留 `.total-info`、空态样式，颜色改 CSS 变量

### 3.5 category（类目管理）

**WXML：**
- 类目树行：保留自定义（mp-cell 不适合有 inline 操作按钮的树形布局），颜色改 CSS 变量
- FAB 添加按钮：保留自定义，颜色改 `var(--primary)`
- 编辑弹窗：自定义 modal → `<mp-dialog>`
  ```xml
  <mp-dialog
    show="{{showEditModal}}"
    title="编辑类目"
    buttons="{{[{text:'取消',type:'default'}, {text:'确定',type:'primary'}]}}"
    bindbuttontap="onDialogButtonTap"
  >
    <!-- 内容 slot：名称输入 + 图标选择 -->
  </mp-dialog>
  ```

**JS 变化：**
- 新增 `onDialogButtonTap(e)` — 根据 index 判断取消/确定
- 删除 `onCloseModal` 简单方法（mp-dialog 的 buttontap 统一处理）

**WXSS：**
- 删除 `.modal-overlay`、`.modal-content`、`.modal-header`、`.modal-footer`、`.btn-cancel`、`.btn-confirm`（mp-dialog 自带）
- 保留 `.cat-group`、`.cat-row`、`.inline-form` 等树形/表单样式，颜色改 CSS 变量

### 3.6 index（首页）

**WXML：**
- 资产卡片：保留自定义（WeUI 无 card），颜色改 CSS 变量
- 累计统计卡片：保留自定义，颜色改 CSS 变量
- 最近记录列表：自定义 list → `<mp-cells>` + `<mp-cell>`
  ```xml
  <mp-cells title="最近记录">
    <mp-cell title="{{item.categoryName}}" value="{{item.type === 'income' ? '+' : '-'}}¥{{item.amount}}" link>
      <text slot="icon">{{item.categoryIcon}}</text>
      <view slot="footer">
        <text style="font-size:22rpx;color:var(--text-secondary)">{{item.dateDisplay}}</text>
      </view>
    </mp-cell>
  </mp-cells>
  ```
- FAB 按钮：保留自定义，颜色改 `var(--primary)`（#4CAF50 → #07C160）
- 空态：保留自定义，颜色改 CSS 变量

**WXSS：**
- 删除 `.recent-list`、`.recent-item`、`.recent-left`、`.recent-amount`（mp-cells/cell 自带）
- 保留 `.overview-card`、`.summary-card`、`.fab`，颜色改 CSS 变量

## Step 4: 迁移顺序

1. **app.wxss** — 全局样式基础（所有页面依赖）
2. **mine** — 最适合 WeUI 组件替换（cells/cell + half-screen-dialog）
3. **index** — 最近记录改 mp-cells/cell
4. **record-detail** — slideview 替换编辑/删除
5. **category** — dialog 替换编辑弹窗
6. **record** — 提交按钮改 WeUI，其余调色
7. **statistics** — 主要是调色，类目排行改 mp-cells/cell

## Step 5: 风险和回退

| 风险 | 说明 | 回退方案 |
|------|------|----------|
| mp-grids 不支持 emoji | grid icon 只认 WeUI 内置图标名 | record 页类目网格保留自定义 grid |
| mp-cell slot emoji | slot="icon" 放 emoji text 可能样式不对 | 用 `<view slot="icon"><text>emoji</text></view>`，加 inline style 调字号 |
| mp-half-screen-dialog 内容区 | slot 自定义内容区域高度/padding 可能需调 | 用 CSS 变量覆盖 WeUI 内部样式 |
| mp-slideview 与 mp-cell 嵌套 | 两者 slot 交互可能有冲突 | 测试后如不兼容，保留自定义列表 + 手动左滑实现 |
| mp-dialog 表单内容 | dialog body slot 放 input + icon picker 可能 overflow | 加 `.weui-dialog__bd` overflow 样式 |
| npm 构建失败 | 微信开发者工具 npm 构建偶发问题 | 手动复制 weui-miniprogram 源码到 miniprogram_npm/ |

## 不涉及变更

- 所有云函数（数据隔离不变）
- app.js（globalData/userInfo 不变）
- Canvas 图表代码（statistics 的 ec-canvas / custom canvas 绘制逻辑不变）
- 页面 JS 业务逻辑（仅 record-detail 的编辑/删除事件合并，category 的弹窗事件合并）

## 验证方式

1. 全局：页面底色从白变灰(#EDEDED)，卡片白底浮在灰底上
2. mine：菜单列表是标准 WeUI cells 样式；授权弹层是标准半屏弹层
3. index：最近记录是标准 WeUI cell 样式；FAB 从 #4CAF50 变 #07C160
4. record-detail：列表项左滑出现"编辑"/"删除"按钮
5. category：编辑弹窗是标准 WeUI dialog
6. record：提交按钮是标准 WeUI primary 按钮
7. statistics：配色统一为微信绿，canvas 图表正常显示
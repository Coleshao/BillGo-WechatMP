# BillGo 测试工具

本目录存放与主体小程序无关的测试工具代码。需要使用测试工具时，按以下步骤操作：

## 测试数据生成器

### 还原到项目中

1. **测试页面**：将 `test-page/` 下的 4 个文件复制到 `miniprogram/pages/test/`
   - `test.js`、`test.wxml`、`test.wxss`、`test.json`

2. **注册页面**：在 `miniprogram/app.json` 的 `pages` 数组中添加 `"pages/test/test"`

3. **云函数**：将 `test-cloudfunction/` 下的文件复制到 `cloudfunctions/testData/`
   - 然后在微信开发者工具中右键 `cloudfunctions/testData/` → "上传并部署"

4. **入口按钮**：在 `miniprogram/pages/index/index.wxml` 的 `<view class="quick-actions">` 中添加：
   ```
   <view class="action-btn" bindtap="goTest">
     <text class="action-icon">🧪</text>
     <text class="action-text">测试数据</text>
   </view>
   ```
   并在 `index.js` 中对应添加 `goTest()` 方法。

### 使用说明

1. 首次使用先点击"初始化类目"
2. 生成数量建议 50-100 条
3. 测试数据包含最近 6 个月的随机账单
4. 包含各类支出和收入记录
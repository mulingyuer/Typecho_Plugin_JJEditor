# 计划 03：Typecho 1.3 兼容性修复

## 目标

修复插件在 Typecho 1.3 后台的注入、配置、DOM 初始化和表单同步问题。

## 前置条件

- 已完成计划 02，生产构建可重复成功。
- 已安装可回滚的构建产物。
- 已确认升级前后台 DOM 和配置行为。

## 具体步骤

### 1. 审计插件入口

- [ ] 检查 [Plugin.php](../Plugin.php) 中的命名空间、接口方法和类型兼容性。
- [ ] 核对以下方法：
  - `activate()`
  - `deactivate()`
  - `config(Form $form)`
  - `personalConfig(Form $form)`
  - `header($header)`
  - `footer()`
  - `isEditPage()`
- [ ] 确认每个钩子方法返回值符合 Typecho 1.3 要求。
- [ ] 停用插件时不得注册残余资源或全局监听。

### 2. 修复编辑页判断

- [ ] 将现有字符串包含判断重构为可测试的函数。
- [ ] 同时覆盖：
  - `write-post.php`
  - `write-page.php`
  - 后台目录不是根目录的子路径部署。
  - 带查询参数的编辑 URL。
  - 非编辑后台页误注入。
- [ ] 优先使用 Typecho 已提供的请求/路由能力，避免只依赖匹配字符串。
- [ ] 给判断函数补充 PHP 单元或独立脚本验证。

验收用例：

```text
/admin/write-post.php              -> true
/admin/write-page.php?cid=1        -> true
/admin/manage-posts.php            -> false
/admin/options-plugin.php          -> false
/blog/admin/write-post.php         -> true
```

### 3. 修复配置读取

- [ ] 为 `linkage`、`math` 和 `mermaid` 设置明确默认值：
  - `linkage=off`
  - `math=off`
  - `mermaid=off`
- [ ] 对配置值只接受 `on/off`，未知值回退默认值。
- [ ] 不允许配置值进入未经编码的资源属性或 URL。
- [ ] 将重复的配置读取集中到一个方法或函数。
- [ ] 核对配置面板保存后重新激活或刷新时值仍有效。

### 4. 修复资源 URL

- [ ] 检查 `pluginUrl`、`themeUrl` 和插件目录拼接。
- [ ] 禁止使用未编码的尾部斜杠拼接重复生成 `//`。
- [ ] 确认下列资源实际存在：
  - `dist/style.css`
  - `dist/jj_editor.iife.js`
  - `dist/js/init.js`
  - `dist/js/highlight.min.js`
  - `dist/katex/katex.min.css`
  - `dist/katex/katex.min.js`
  - `dist/js/mermaid.min.js`
- [ ] 为可选资源增加存在性检查；不存在时不阻断主编辑器。
- [ ] 为主脚本和样式提供部署目录不一致时的诊断日志或后台提示。

### 5. 修复 DOM 初始化

- [ ] 在 [src/core/index.ts](../src/core/index.ts) 中改为容错选择：
  - `document.getElementById("text")`
  - `.jj-editor-container`
- [ ] 缺少原始 textarea 时停止初始化并记录清晰错误。
- [ ] 缺少容器时停止初始化，不覆盖原始 textarea。
- [ ] 确保构造函数在后台重复初始化时不会重复挂载。
- [ ] 将动态 `<link>` 初始化集中管理并避免重复元素。
- [ ] 给样式、主题和友链初始化分别增加守卫。

### 6. 修复配置元素读取

- [ ] 核对自定义字段选择器是否随 Typecho 1.3 变化。
- [ ] 缺少文章主题字段时使用默认 `juejin`。
- [ ] 缺少代码高亮字段时不访问 `.value`。
- [ ] 缺少友链复选框时不注册监听。
- [ ] 对空字符串、未知主题和值为多个选项的情况建立兼容逻辑。

### 7. 修复 textarea 同步

- [ ] 去除同步逻辑中的定时器副作用和重复光标移动。
- [ ] 只有真实 value 差异时更新另一侧。
- [ ] 保存原始 setter，仅在类型和目标元素匹配时调用。
- [ ] Bytemd 触发 `change` 时同步原始 textarea。
- [ ] 外部代码更新 textarea 时同步 Bytemd。
- [ ] 保留表单提交时 textarea 的最终值。
- [ ] 保存草稿、切换版本和刷新时不丢失未保存内容。

建议拆分实现：

```text
readInitialValue()
syncEditorToTextarea()
syncTextareaToEditor()
installTextareaWatcher()
destroy()
```

### 8. 修复友链和主题字段

- [ ] 将友链复选框监听改为值变化后更新唯一 `<link>`。
- [ ] 取消选择时移除 `href` 或设置空值，二者在实现中统一。
- [ ] 将主题 `<link>` 保存为成员并防止重复追加。
- [ ] 切换主题后只更新对应 `<link>`，不重新创建整个编辑器。

### 9. 增加生命周期清理

- [ ] 为重复初始化和页面销毁准备清理函数。
- [ ] 移除主题、友链和 textarea 的监听器。
- [ ] 移除插件动态创建的唯一样式元素。
- [ ] 不清理 Typecho 自身的 DOM 和监听器。

验收标准：

- [x] Typecho 1.3 文章页加载无 JS/PHP 异常。
- [x] 独立页面加载无 JS/PHP 异常。
- [x] 后台管理页不注入编辑器资源。
- [x] 缺少配置值时使用安全默认值。
- [x] 缺少 DOM 元素时插件静默回退或给出可定位错误。
- [x] 保存草稿和发布文章后内容无变化。
- [x] 停用插件后不会残留监听器或动态样式。
- [x] 新实现有至少一份自动或手动回归记录。

执行记录：

```text
执行人：Copilot CLI
开始日期：2026-12-05
完成日期：2026-12-05
目标 Typecho：1.3.0
目标 PHP：8.2.30（容器内 CLI 与 Apache 模块一致）
修改文件：
  Plugin.php（入口/配置/资源/字段）
  src/core/index.ts（DOM 初始化/双向同步/清理）
  public/js/init.js（容器插入容错）
  tests/PluginTest.php（新增独立回归脚本）
回归问题：
  - 真实 Apache 场景下 /admin/foo/write-post.php、/admin/write-post.php/1 等异常路径由兜底
    URL 判断决定是否注入；本地独立 Request 探针的 SCRIPT_NAME=REQUEST_URI 用例与真实
    Web 请求语义不同，已在测试脚本中标注为“兜底可注入”，不影响验收用例。
回滚提交：基线 2912c6f7（本次改动提交 30c0870，回滚即 revert 该提交）
验收结果：通过
```

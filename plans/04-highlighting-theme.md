# 计划 04：代码高亮与主题联动重构

## 目标

明确编辑器预览和 JJ主题 Shiki 前台高亮的职责，保留兼容回退并修复主题联动。

## 前置条件

- 已完成计划 03 的 DOM 和资源注入修复。
- 已确认 JJ主题的实际 Shiki 配置、产物和代码块 DOM。
- 已确认旧主题的 CSS 路径和字段值。

## 已确认的主题仓库事实

以下事实已在 [Typecho_Theme_JJ](../../Typecho_Theme_JJ) 当前源码中确认：

- 主题依赖 `shiki 4.6.0` 和 `@shikijs/themes 4.6.0`。
- 前台代码高亮由 `src/modules/markdown/features/code-highlight/` 实现。
- 前台代码块 DOM 和头部由 `src/modules/markdown/features/code-block/index.ts` 生成。
- 未识别语言会降级为 `text`，渲染失败也应保留纯文本。
- 自定义字段为：
  - `markdownTheme`：文章主题。
  - `highlightTheme`：代码高亮主题，空值表示主题配套或无自定义。
- `highlightTheme` 的后台旧 key 在主题端映射为 Shiki 主题 id。
- Shiki 使用按需动态加载主题和语言，不要求插件自行实现相同高亮流程。
- 当前主题端已有的回退主题为 `juejin`。

## 具体步骤

### 1. 调查主题仓库结构

- [ ] 在 [Typecho_Theme_JJ](https://github.com/mulingyuer/Typecho_Theme_JJ) 核对：
  - Shiki 运行时或构建产物位置：`src/modules/markdown/features/code-highlight/`。
  - Markdown 主题入口：`src/modules/markdown/`。
  - 主题映射：`src/modules/markdown/features/code-highlight/theme-map.ts`。
  - 主题登记表：`src/modules/markdown/features/code-highlight/themes/index.ts`。
  - 语言映射：`src/modules/markdown/features/code-highlight/lang-map.ts`。
  - 主题配置字段名：`src/functions/utils.php`。
  - 代码块输出的 DOM 类名和属性：`src/modules/markdown/features/code-block/index.ts`。
- [ ] 记录支持的语言、主题名称和回退主题。
- [ ] 不假设主题仓库与插件仓库共享构建产物。

### 2. 明确高亮方案

采用以下决策之一并记录：

- [ ] 方案 A：继续使用 Highlight.js 作为编辑器预览近似高亮，Shiki 只负责前台（当前最小兼容方案）。
- [ ] 方案 B：编辑器预览复用主题或共享 Shiki 配置。
- [ ] 方案 C：替换为单一新渲染方案并完整移除旧高亮依赖。

若选择方案 A，必须满足：

- 编辑器预览不承诺与前台完全一致。
- 仍保留独立的插件内置 highlight.css。
- 未识别语言时使用普通文本或默认语言回退。

若选择方案 B，必须满足：

- 可确认浏览器环境可运行且包体可接受。
- 主题切换可重新应用正确主题。
- 不影响可选依赖关闭时的基础编辑。

### 3. 重构高亮插件

- [ ] 修改 [src/core/plugins/highlight.ts](../src/core/plugins/highlight.ts)：
  - 移除 `@ts-nocheck`。
  - 增加初始化状态。
  - 增加重复执行防护。
  - 未识别或空语言不抛出异常。
- [ ] 使用 `pre > code` 精确选择器，避免重复高亮整个页面。
- [ ] 已经被高亮的元素不重复执行，除非主题切换需要。
- [ ] 初始化失败时保留原始代码文本和基础样式。
- [ ] 对异步插件添加取消或销毁保护。

### 4. 重构主题状态

- [ ] 在 [src/core/index.ts](../src/core/index.ts) 建立主题状态统一入口：

```text
getArticleTheme()
getHighlightTheme(articleTheme)
applyArticleTheme(theme)
applyHighlightTheme(theme)
handleArticleThemeChange(theme)
handleHighlightThemeChange(theme)
```

- [ ] 不直接散落读取和拼接主题 URL。
- [ ] 将主题映射集中到 [src/core/constant/markdown.ts](../src/core/constant/markdown.ts)。
- [ ] 不允许未知主题落入任意资源路径。

### 5. 修复联动逻辑

- [ ] 联动关闭时加载：
  - `plugin-href/css/base.css`
  - `plugin-href/css/juejin.css`
  - `plugin-href/css/highlight_juejin.css`
- [ ] 联动开启时：
  - 根据文章主题读取主题 CSS。
  - 根据代码高亮字段读取代码 CSS。
  - 字段为空时使用文章主题对应映射。
- [ ] 文章主题切换时：
  - 更新文章主题 CSS。
  - 当代码主题字段为空时同步更新映射后的代码主题。
  - 当代码主题字段非空时保持用户选择。
- [ ] 代码主题切换时只更新代码主题 CSS，不改文章主题。

### 6. 增加资源回退

- [ ] 建立主题资源不存在时的回退顺序：
  - 用户指定主题。
  - 主题默认映射。
  - 插件内置 `juejin`。
- [ ] 对无法加载的 CSS 不阻止编辑器初始化。
- [ ] 提供控制台诊断，不暴露用户不必要的后台错误。
- [ ] 若主题地址返回 404，保留最后有效主题或内置主题。

### 7. 清理重复和过期资源

- [ ] 列出旧 `highlight.min.js`、highlight CSS 和主题 CSS 的加载位置。
- [ ] 确保不会重复注入相同 link/script。
- [ ] 删除无效或仅曾用于旧主题的代码分支。
- [ ] 保持 Shiki 前台不依赖插件注入的 Highlight.js 全局变量。

### 8. 验证 Shiki 边界

- [ ] 前台只验证最终代码块视觉与主题配置，不要求插件构建 Shiki。
- [ ] 检查前台代码块在以下条件下是否正常：
  - 默认主题。
  - 暗色主题。
  - 未识别语言。
  - 空代码块。
  - 多行代码。
- [ ] 检查插件预览缺少 Shiki 特效时不影响基础代码阅读。

验收标准：

- [ ] 联动关闭时内置主题完整可用。
- [ ] 联动开启时文章主题切换立即生效。
- [ ] 代码主题字段为空时能按文章主题映射。
- [ ] 代码主题字段有值时切换主题不会被文章主题覆盖。
- [ ] 缺失主题资源时回退到内置主题。
- [ ] 不重复注入资源。
- [ ] Highlight.js 不与 Shiki 前台产生运行时冲突。
- [ ] 未识别语言不会阻断预览。

执行记录：

```text
执行人：
开始日期：
完成日期：
高亮方案：
主题仓库提交：
修改文件：
回退主题：
验收结果：
回滚提交：
```

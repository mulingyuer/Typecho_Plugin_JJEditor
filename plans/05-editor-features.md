# 计划 05：编辑器功能与状态修复

## 目标

修复并完善编辑器初始化、同步、图片、公式、Mermaid、原生 HTML 和常用工具。

## 前置条件

- 已完成计划 03 和计划 04。
- 编辑器可在 Typecho 1.3 测试站加载。
- 可访问 Typecho 原生图片选择器和表单保存流程。

## 具体步骤

### 1. 修复编辑器生命周期

- [ ] 将初始化拆分为配置、样式、插件和实例四个阶段。
- [ ] 缺少配置时使用计划 03 规定的默认值。
- [ ] 缺少容器时不创建实例。
- [ ] 缺少原始 textarea 时不创建实例。
- [ ] 重复调用构造函数时先销毁旧实例。
- [ ] 在实例销毁时移除监听和动态资源。

建议生命周期：

```text
constructor()
  -> getConfig()
  -> initPreviewStyle()
  -> initLinksPreviewStyle()
  -> initEditor()
  -> bindEvents()
destroy()
```

### 2. 修复双向同步

- [ ] 初始 value 只读取一次原始 textarea。
- [ ] Bytemd change 只更新原始 textarea，不触发 setter 递归同步。
- [ ] textarea setter 只在 value 有变化时更新 Bytemd。
- [ ] 同步过程中保留光标位置和选择范围。
- [ ] 外部脚本更新 textarea 时更新编辑器。
- [ ] 表单提交前确认 textarea 是最终值。
- [ ] 新增以下测试内容：
  - 插入中文和英文。
  - 光标中间插入。
  - 全选替换。
  - 撤销和重做。
  - 切换预览。
  - 保存草稿。
  - 发布文章。
  - 刷新页面。

### 3. 修复图片按钮

- [ ] 修改 [src/core/plugins/image.ts](../src/core/plugins/image.ts)。
- [ ] 缓存原生图片按钮只在按钮存在时生效。
- [ ] 点击时检查按钮是否仍连接到 DOM。
- [ ] 用户取消选择时不写入 Markdown。
- [ ] 插入成功时保留 Typecho 原有插入逻辑。
- [ ] 插入失败时显示可定位提示并保持编辑器可用。
- [ ] 不重复注册原生图片按钮监听。

### 4. 修复数学公式插件

- [ ] 修改 [src/core/plugins/math.ts](../src/core/plugins/math.ts)。
- [ ] 移除 `@ts-nocheck`。
- [ ] 保持行内公式和块级公式模板不变。
- [ ] 初始化 KaTeX 前检查全局或动态导入是否成功。
- [ ] 已渲染公式标记并避免重复渲染。
- [ ] 渲染失败时保留原始公式文本。
- [ ] 确认关闭公式配置时不加载 KaTeX JS/CSS。

验收用例：

```markdown
$E=mc^2$

$$
\int_a^b f(x)\,dx
$$
```

### 5. 修复 Mermaid 插件

- [ ] 修改 [src/core/plugins/mermaid.ts](../src/core/plugins/mermaid.ts)。
- [ ] 移除 `@ts-nocheck`。
- [ ] 移除空的 `catch(() => {})`，记录可诊断错误或保留源码。
- [ ] Mermaid 渲染失败时保留 `<pre><code>` 源码。
- [ ] 为每次渲染使用唯一容器 ID。
- [ ] 重复切换预览时不重复替换已渲染容器。
- [ ] 关闭 Mermaid 配置时不加载 Mermaid 资源。
- [ ] 初始化失败不影响普通 Markdown 预览。

验收用例至少覆盖：

- 流程图。
- 序列图。
- 饼图。
- 不合法语法。

### 6. 修复代码高亮插件

- [ ] 修改 [src/core/plugins/highlight.ts](../src/core/plugins/highlight.ts)。
- [ ] 移除模块级不受控全局状态。
- [ ] 等待异步初始化完成后再处理代码块。
- [ ] 重复渲染时不破坏已有 DOM。
- [ ] 缺少 `window.hljs` 时可选择动态导入或关闭高亮。
- [ ] 保留普通 `<pre><code>` 回退。

### 7. 修复原生 HTML 与链接预览

- [ ] 记录 `rehype-raw` 的真实可用范围和风险。
- [ ] 对脚本和可疑事件属性保持安全限制。
- [ ] 确认普通链接、锚点和图片在预览中正常。
- [ ] 对原生 HTML 附加现有 README 限制说明，不承诺全部支持。
- [ ] 仅修复可安全解决的差异，不引入新的 HTML 渲染安全风险。

### 8. 完善工具与文案

- [ ] 检查 [src/core/language/zh.ts](../src/core/language/zh.ts) 的中英文文案。
- [ ] 检查公式、Mermaid 和图片工具标题是否一致。
- [ ] 为常用工具补充实际可用的 cheatsheet。
- [ ] 不新增默认加载重依赖的工具。
- [ ] 评估以下功能是否纳入下一个可选迭代：
  - 粘贴图片。
  - 拖拽上传。
  - 字数统计。
  - 大纲目录。
  - 自动保存状态。

### 9. 新增可验证断言

至少建立以下断言：

- [ ] 初始 textarea value 等于 Bytemd 初始 value。
- [ ] Bytemd change 后 textarea value 等于 change value。
- [ ] textarea 外部更新后 Bytemd value 等于 textarea value。
- [ ] 禁用公式时页面不请求 KaTeX 资源。
- [ ] 禁用 Mermaid 时页面不请求 Mermaid 资源。
- [ ] 图片取消不会生成空插入文本。
- [ ] 渲染失败不会清空普通文章内容。

验收标准：

- [ ] 编辑保存链路在 Typecho 1.3 通过。
- [ ] 光标和选择范围不因同步而异常跳动。
- [ ] 图片、公式、Mermaid 和高亮关闭时不会加载重资源。
- [ ] 渲染失败不影响普通 Markdown。
- [ ] 重复切换预览不会重复渲染或重复注入。
- [ ] 不修改已保存文章的 Markdown 格式。
- [ ] 常用 GFM 内容可预览且控制台无未处理异常。

执行记录：

```text
执行人：
开始日期：
完成日期：
修改文件：
同步测试：
可选功能测试：
已知限制：
回滚提交：
验收结果：
```

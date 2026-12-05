# Typecho_Plugin_JJEditor

Typecho 插件-《掘金编辑器》

一款基于掘金开源编辑器打造的 Typecho 文章编辑器，让你在博客后台也能获得接近掘金的写作与预览体验。

- 编辑器预览与《Typecho_Theme_JJ》主题联动，效果与前台保持一致。
- 支持数学公式、Mermaid 图表（可选开关，默认关闭）。
- 原生 HTML 安全预览、代码高亮与主题一致。
- 编辑器会按掘金样式回退渲染，即使未使用联动主题也能良好预览。

## 仓库镜像地址

由于国内部分用户反馈 GitHub 不方便查看，特意提供了国内的 Gitee 地址。

Gitee 仓库：[Typecho_Plugin_JJEditor](https://gitee.com/mulingyuer/Typecho_Plugin_JJEditor)

## 效果图

![Typecho_Plugin_JJEditor 预览图](/docs/images/Typecho_Plugin_JJEditor01.gif)

## 联动主题

[《Typecho_Theme_JJ 高仿掘金主题》](https://github.com/mulingyuer/Typecho_Theme_JJ)

## 功能特性

### 原生 HTML 预览

编辑器预览会对 Markdown 中直接书写的 HTML 做安全处理后展示，边界如下：

- 已支持：常见行内/块级标签（`div`、`span`、`iframe`、`video`、`audio`、`table` 等）与允许的属性会保留。
- 会被过滤：`<script>`、`<style>`、事件属性（`onclick`、`onerror` 等）、`javascript:` 等危险内容。
- 因此可以直接插入的 HTML（例如 B 站、YouTube 等 iframe 嵌入）可以正常预览；但依赖脚本或事件驱动的片段不会按原始行为执行。
- 预览仅为编辑期回显，不会改写文章内容；发布后前台展示取决于主题与解析插件，插件不承诺与前台完全一致。

### 代码高亮

编辑器预览的代码高亮与《Typecho_Theme_JJ》前台一致，未识别或留空的语言按纯文本渲染，不会阻断预览。

- 文章「文章代码块主题」字段为空时，按文章主题自动映射。
- 字段有值时以字段为准，切换文章主题不会覆盖你的选择。

### 可选功能

数学公式、Mermaid、友链样式默认关闭，开启后才会加载相关脚本和样式，避免拖累后台打开速度。

- 数学公式、Mermaid 依赖体积较大，按需开启。
- 主题联动默认关闭，预览默认加载内置掘金样式；开启后预览会加载主题的文章样式，代码高亮跟随「文章代码块主题」字段。

![Typecho_Plugin_JJEditor 配置](/docs/images/Typecho_Plugin_JJEditor02.jpg)

> Typecho 默认解析器不支持数学公式和 Mermaid，若需要前台正确展示，请配合增强解析插件使用，例如 [typecho-markdown](https://github.com/mrgeneralgoo/typecho-markdown)。

## 安装与升级

- 下载 Release 中的 `Typecho_Plugin_JJEditor.zip`，解压后根目录必须是 `Typecho_Plugin_JJEditor/`，其下包含 `Plugin.php`、`README.md` 和 `dist/`。不要把顶层目录去掉，否则 Typecho 无法识别安装路径。
- 安装或升级请直接使用新包整包替换插件目录：既可以解压覆盖旧目录，也可以先删除旧插件目录后再解压新包，避免残留旧文件导致资源缺失或诊断异常。

## 使用注意事项

1. 更新插件前请先禁用本插件，更新完内容后再启用，以免出现问题。
2. 启用后清理浏览器缓存（Ctrl + Shift + R），避免样式不更新。
3. 编辑器 JS/CSS 资源提供了 gzip 和 br 压缩版本：站点支持时可直接使用压缩资源以加快加载；不支持时会自动回退到未压缩的同名文件。
4. 编辑页出现 HTML 注释形式的 `[Typecho_Plugin_JJEditor]` 诊断信息时，表示某个必需资源缺失，请确认已完整构建并整包覆盖。

## 开发者指南

面向二次开发与构建发布的内容，普通用户无需关注。

### 版本与兼容性

| 项         | 值                                                               |
| ---------- | ---------------------------------------------------------------- |
| 当前版本   | 1.3.1                                                            |
| Typecho    | 1.3.0（PHP 8.2 实测）                                            |
| 数据库     | MySQL 5.7 / MySQL 8.0 / SQLite / PostgreSQL 16                   |
| 构建环境   | Node.js 24、pnpm 12.5（`.node-version` / `packageManager` 统一） |
| 构建工具链 | Vite 8、TypeScript 7、Sass 1.108                                 |
| 编辑器核心 | Bytemd 1.22 + Svelte 5                                           |
| 高亮       | Shiki 4.6（`@shikijs/langs`、`@shikijs/themes` 同步 4.6）        |
| 公式与图表 | KaTeX 0.19、Mermaid 12（仅开启对应开关后加载）                   |

- 发布包固定包含完整资源：公式与 Mermaid 依赖位于 `dist/katex`、`dist/js/mermaid.min.js`，未开启对应开关时不会加载，可放心整包安装。

### 源码与产物结构

- `src/Plugin.php` 是唯一的 PHP 源码入口，承载 Typecho Hook 与资源注入逻辑，仓库根目录不再保留第二份入口。
- `src/main.ts`、`src/core/` 与 `src/styles/` 为前端源码；`public/` 是构建前的静态资源源目录。
- `dist/` 只保存可直接安装的构建产物（`Plugin.php`、`README.md`、`style.css`、`jj_editor.js`、`js/`、`css/`、`chunks/`、`katex/`），不提交仓库、不手工编辑。
- Typecho 要求插件入口 PHP 位于插件目录根，因此构建会把 `src/Plugin.php` 复制为 `dist/Plugin.php`、把根 `README.md` 复制为 `dist/README.md`；安装解压后整目录即为插件本身。

### 构建与发布

- `pnpm dev`：开发监听构建，使用 development 模式，不改变生产构建行为。
- `pnpm build`：纯生产构建；清空并重建 `dist/`，并复制入口与说明，不执行类型检查。
- `pnpm typecheck`：仅类型检查。
- `pnpm lint`：使用 oxlint 静态检测。
- `pnpm lint:fix`：自动修复可修复的 lint 问题。
- `pnpm format`：使用 oxfmt 格式化受支持的源码文件。
- `pnpm format:check`：只检查格式，不修改文件。
- `pnpm check`：并行执行 `lint` 和 `format:check`。
- `pnpm fix`：依次执行 `lint:fix` 和 `format`。
- `pnpm update-version`：交互式更新版本号（`bumpp`），并同步 `src/Plugin.php` 的 `@version` 与 README「当前版本」。
- `pnpm verify-version`：只校验 `package.json`、`src/Plugin.php` 的 `@version` 与 README「当前版本」一致。
- `pnpm zip`：仅校验并打包已有 `dist/`，不重新构建。
- `pnpm build-zip`：先校验版本，再打包已有 `dist/` 生成 `release/Typecho_Plugin_JJEditor.zip`；不隐式执行构建，`dist/` 缺失或未构建会明确报错。
- `pnpm release`：`update-version` → `build` → `build-zip` 的完整发布流程。

发布包结构固定为顶层 `Typecho_Plugin_JJEditor/`，其下含唯一入口 `Plugin.php`、`README.md` 和 `dist/`；包内不会出现 `src/`、`node_modules/`、`.git/` 或失效的 `.gz/.br` 副本。`main` 分支推送后由 GitHub Actions 自动构建、打包并发布到 Release。

### 已知约束

- `remark-math` 有意保持 `^5.1.1`：`remark-math` 6（`mdast-util-math` v3）与 bytemd 内置 `remark-parse` 10 组合时，行内/块级公式不再生成 `span.math-inline` / `span.math-display`，而退化为 `code.language-math`，导致 KaTeX 选择器 `.math.math-inline` 失配、公式不出图。升级该包前需先统一 bytemd 与 remark 主版本。

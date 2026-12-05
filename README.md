# Typecho_Plugin_JJEditor

Typecho 插件-《掘金编辑器》

这段时间逛掘金发现掘金居然开源了文章编辑器，于是想着自己也照葫芦画瓢整一个给博客用，于是花了点时间研究，发现这玩意文档跟没有一样，难受的一批，折腾了好久才搞出来这一版。

目前存在一个缺陷就是直接在编辑器插入原生 html 标签，编辑器的预览无法正确的展示，但是前端查看内容是在的，这个目前没找到解决方案，等后续看看吧。

编辑器和高仿掘金主题实现主题展示联动，支持数学公式和 mermaid 图表，但是由于 Typecho 默认的解析器不支持，所以即便你通过编辑器使用了该功能，实际页面也无法正确展示，如果你需要的话可以去找一些增强解析的插件，比如：[typecho-markdown](https://github.com/mrgeneralgoo/typecho-markdown)，使用这个插件可以让 Typecho 前端正确解析数学公式和 mermaid 图表。

## 仓库镜像地址

由于国内部分用户反馈github不方便查看，特意加了国内的Gitee地址。

Gitee仓库：[Typecho_Plugin_JJEditor](https://gitee.com/mulingyuer/Typecho_Plugin_JJEditor)

## 效果图

![Typecho_Plugin_JJEditor预览图](/docs/images/Typecho_Plugin_JJEditor01.gif)

## 联动主题

[《Typecho_Theme_JJ 高仿掘金主题》](https://github.com/mulingyuer/Typecho_Theme_JJ)

## 原生 HTML 支持范围

编辑器预览会对 Markdown 中直接书写的 HTML 做安全处理后展示，具体边界如下：

- 已支持：常见行内/块级标签（`div`、`span`、`iframe`、`video`、`audio`、`table` 等）与允许的属性会保留。
- 会被过滤：`<script>`、`<style>`、事件属性（`onclick`、`onerror` 等）、`javascript:` 等危险内容，避免后台预览成为注入入口。
- 因此可以直接插入的 HTML（例如 B 站、YouTube 等 iframe 嵌入）可以正常预览；但依赖脚本或事件驱动的片段不会按原始行为执行。
- 预览仅为编辑期回显，不会改写文章内容；发布后前台展示取决于主题与解析插件，插件不承诺与前台完全一致。

## 代码高亮

编辑器预览的代码高亮与 [《Typecho_Theme_JJ》](https://github.com/mulingyuer/Typecho_Theme_JJ) 前台一致，使用 Shiki 运行时把 token 样式内联到 `code > span.line`，不再依赖 highlight.js，也不会和前台 Shiki 产生冲突。

- 文章「文章代码块主题」字段为空时，按文章主题自动映射（与主题端 `defaultMarkdownThemeHighlightMap` 一致）。
- 字段有值时以字段为准，切换文章主题不会覆盖你的选择。
- 未识别或留空的语言按纯文本渲染，保留基础样式，不会阻断预览。
- 语言按需加载，仅注册常用语言。

## 主题配置

由于数学公式和 mermaid 图表解析需要比较大的依赖包，为此做成了可选项，默认是关闭了，这样打开编辑器时不会因为网络太差而转圈很久，而且大部分人的博客其实是不怎么用得到的。

主题联动也是默认关闭的，默认会有一个掘金样式文件加载，这样方便在非联动主题下，也能良好的预览内容。开启联动后，预览会加载主题的文章样式，代码高亮跟随「文章代码块主题」字段。

![Typecho_Plugin_JJEditor配置](/docs/images/Typecho_Plugin_JJEditor02.jpg)

## 版本与兼容性

| 项         | 值                                                        |
| ---------- | --------------------------------------------------------- |
| 当前版本   | 1.3.1                                                     |
| Typecho    | 1.3.0（PHP 8.2 实测）                                     |
| 数据库     | MySQL 5.7 / MySQL 8.0 / SQLite / PostgreSQL 16            |
| 构建环境   | Node.js 20+、pnpm 9+（实测 Node.js 26 / pnpm 11）         |
| 构建工具链 | Vite 8、TypeScript 7、Sass 1.108                          |
| 编辑器核心 | Bytemd 1.22 + Svelte 5                                    |
| 高亮       | Shiki 4.6（`@shikijs/langs`、`@shikijs/themes` 同步 4.6） |
| 公式与图表 | KaTeX 0.19、Mermaid 12（仅开启对应开关后加载）            |

可选功能说明：

- 数学公式、Mermaid、友链样式默认关闭；关闭时不加载任何相关脚本或样式。
- 主题联动默认关闭，使用插件内置掘金样式作为预览回退。
- 后台「文章代码块主题」字段为空时按文章主题映射到 Shiki 主题；有值时以字段为准。
- 语言按需加载，未识别语言降级为纯文本，不会阻断预览。

升级说明：

- 发布包解压后根目录必须为 `Typecho_Plugin_JJEditor/`，其下包含 `Plugin.php`、`README.md` 和 `dist/`。不要把这层目录去掉，否则 Typecho 无法识别安装路径。
- 仅替换 `dist/` 内文件而保留旧 `Plugin.php` 可能导致资源缺失诊断；建议整包替换。
- 公式与 Mermaid 依赖在 `dist/katex`、`dist/js/mermaid.min.js`；不需要这两项功能时可只保留 `Plugin.php`、`README.md` 与 `dist/style.css`、`dist/jj_editor.js`、`dist/js/init.js`、`dist/css/*` 及 `dist/chunks/*` 中主入口引用的语言 chunk。
- `remark-math` 有意保持 `^5.1.1`：`remark-math` 6（`mdast-util-math` v3）与 bytemd 内置 `remark-parse` 10 组合时，行内/块级公式不再生成 `span.math-inline` / `span.math-display`，而退化为 `code.language-math`，导致 KaTeX 选择器 `.math.math-inline` 失配、公式不出图。升级该包前需先统一 bytemd 与 remark 主版本。

## 源码与产物结构

- `src/Plugin.php` 是唯一的 PHP 源码入口，承载 Typecho Hook 与资源注入逻辑，仓库根目录不再保留或维护第二份入口。
- `src/main.ts`、`src/core/` 与 `src/styles/` 为前端源码；`public/` 是构建前的静态资源源目录。
- `dist/` 只保存可直接安装的构建产物（`Plugin.php`、`README.md`、`style.css`、`jj_editor.js`、`js/`、`css/`、`chunks/`、`katex/`），不提交仓库、不手工编辑。
- Typecho 要求插件入口 PHP 位于插件目录根，因此构建会把 `src/Plugin.php` 复制为 `dist/Plugin.php`、把根 `README.md` 复制为 `dist/README.md`；安装解压后整目录即为插件本身。

## 构建与发布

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

## 注意事项

1. 更新插件前请先禁用本插件，更新完插件内容后再启用，以免出现问题。
2. 启用后清理下浏览器缓存（CTRL+SHIFT+R），以避免样式不更新问题。
3. 编辑器 js 和 css 资源文件都进行了 gzip 和 br 压缩处理，如果你的站点支持，可以直接使用已经提供的压缩资源，以提高加载速度；不支持时会自动回退到未压缩的同名文件。
4. 编辑页出现 HTML 注释形式的 `[Typecho_Plugin_JJEditor]` 诊断信息时，表示某个必需资源不存在，请确认已完整执行构建并整包覆盖。

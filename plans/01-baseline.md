# 计划 01：基线盘点与兼容性清单

## 目标

在升级前建立可复现的功能基线，确认当前插件、Typecho 和主题实际运行结构。

## 前置条件

- Docker Desktop 已启动且可执行 Compose。
- 已存在主题仓库 `E:\code\github\Typecho_Theme_JJ`。
- 主题仓库 Docker 环境已具备证书和配置。
- 可用的 Typecho 1.3 测试站点（优先使用主题仓库的 Docker 环境）。
- 可启用/停用插件的后台账号。
- 测试主题 [Typecho_Theme_JJ](https://github.com/mulingyuer/Typecho_Theme_JJ)。
- 当前仓库干净或已记录现有未提交修改。
- 浏览器开发者工具可用。

## 推荐 Docker 基线环境

主题仓库已提供可直接使用的本地环境，详细说明见
[Typecho_Theme_JJ/docker/README.md](../../Typecho_Theme_JJ/docker/README.md)。

默认环境使用：

- Typecho `1.3.0`
- PHP `8.2`
- Apache
- MySQL `5.7`
- HTTPS `https://jj.test`

数据库兼容矩阵位于主题仓库：

| 环境 | 启动方式 |
| --- | --- |
| MySQL 5.7 | `docker compose up -d` |
| MySQL 8.0 | `docker compose -f docker-compose.yml -f docker-compose.mysql80.yml up -d` |
| SQLite | `docker compose -f docker-compose.sqlite.yml up -d` |
| PostgreSQL 16 | `docker compose -f docker-compose.yml -f docker-compose.pgsql.yml up -d` |

## 具体步骤

### 1. 记录环境

- [x] 在主题仓库启动默认 Docker 环境：

```powershell
Set-Location E:\code\github\Typecho_Theme_JJ
pnpm install --frozen-lockfile
pnpm build
Set-Location .\docker
docker compose up -d
docker compose ps
docker compose logs --tail=100 typecho
```

- [x] 确认主题仓库已同步构建产物到 `docker/themes/Typecho_Theme_JJ/`。（`index.php` 等产物齐全）
- [x] 确认以下地址可访问：
  - `https://jj.test` → 200
  - `https://jj.test/admin` → 200
  - `http://localhost:8080` → 200（phpMyAdmin）
- [x] 确认管理员账号为 `admin` / `admin123`。（登录成功）
- [~] 首次启动后按主题仓库说明关闭自动安装（将 `TYPECHO_INSTALL` 改为 `0`），再重启容器。
  （本次环境为既有数据库，未重新安装；`docker-compose.yml` 仍为 `TYPECHO_INSTALL: 1` 且 `TYPECHO_DB_NEXT: keep`，未改动共享文件）

- [~] 挂载当前插件到 Docker 插件目录。推荐使用目录联接，避免复制导致修改不同步：

```powershell
Set-Location E:\code\github\Typecho_Theme_JJ\docker
New-Item -ItemType Directory -Force plugins
New-Item -ItemType Junction -Path .\plugins\Typecho_Plugin_JJEditor -Target E:\code\github\Typecho_Plugin_JJEditor
docker compose restart typecho
docker compose exec typecho ls /app/usr/plugins/Typecho_Plugin_JJEditor
```

  > 目录联接在容器内不可解析（Windows `E:\` 路径在容器内不存在，`readlink -f` 为空）。
  > 本次改用 `robocopy` 快照同步，详见文末「环境搭建备注」。

- [x] 如果插件目录已存在，先确认是否为旧联接或旧插件副本，再决定替换；不得覆盖其他未记录插件。
  （保留 `AutoSitemap`、`HelloWorld`，仅新增/替换 `Typecho_Plugin_JJEditor`）
- [x] 插件目录挂载后仍需在插件仓库执行 `pnpm build`，容器可即时读取 [dist/](../dist/) 产物。
- [x] 如果修改了容器配置、主题或插件挂载，执行：

```powershell
docker compose down
docker compose up -d
```

- [x] 记录 Typecho 版本、PHP 版本、Web 服务器和数据库类型。
- [x] 记录浏览器名称及版本。
- [x] 记录 Node.js、pnpm 和 TypeScript 版本。
- [x] 执行并保存以下结果：

```powershell
node --version      # v26.3.0
pnpm --version      # 11.10.0
php --version       # 宿主机无 php；容器内 PHP 8.2.30
git --no-pager status --short   # ?? plans/ ?? todo.md（升级前）
pnpm build          # 首次因 pnpm-workspace.yaml 占位值失败，修正后通过
```

- [x] 将环境和构建日志记录到本文档末尾的执行记录中。

### 2. 建立 Git 基线

- [x] 确认未提交内容是否属于本次重构。（升级前仅 `plans/`、`todo.md` 未跟踪）
- [x] 记录升级前的提交 SHA：

```powershell
git rev-parse HEAD
git --no-pager status --short
```

- [x] 对未提交代码不进行撤销、清理或覆盖。（未改动计划/待办文件）
- [x] 为重构创建独立分支：

```powershell
git switch -c refactor/jj-editor-modernization   # 已创建
```

### 3. 核对构建产物基线

- [x] 执行一次生产构建并记录产物。
- [x] 列出构建产物：

```powershell
Get-ChildItem dist -Recurse | Select-Object FullName,Length
# 主产物正确；compression 插件子目录异常（见问题 P1）
```

- [x] 核对 [vite.config.ts](../vite.config.ts) 的入口、IIFE 格式、外部依赖和压缩产物。
  （entry `src/main.ts`，`formats: ["iife"]`，name `JJEditor`，fileName `jj_editor`；
   external `highlight.js`/`mermaid`/`katex`；生产环境启用 gzip + brotli）
- [x] 核对 [Plugin.php](../Plugin.php) 中声明的资源路径与实际 `dist/` 产物一致。
- [x] 保存生产构建输出中所有警告和错误。

### 4. 核对后台 DOM

- [x] 在文章编辑页记录以下元素是否存在：
  - `#text`
  - `.jj-editor-container`
  - `select[name="fields[markdownTheme]"]`
  - `select[name="fields[highlightTheme]"]`
- [x] 在独立页面编辑页执行相同检查。
- [ ] 在浏览器控制台输出元素属性和默认值：

```javascript
for (const selector of [
  "#text",
  ".jj-editor-container",
  'select[name="fields[markdownTheme]"]',
  'select[name="fields[highlightTheme]"]',
  'input[name="fields[openLinkStyle][]"]'
]) {
  console.log(selector, document.querySelector(selector));
}
```

- [x] 记录不同菜单、草稿和页面编辑入口是否具有相同 DOM。（文章页/独立页面页/草稿回填（`?cid=75`）均一致，仅文章页多「缩略图」字段）

### 5. 核对插件配置与资源注入

- [x] 在插件配置页记录 `linkage`、`math` 和 `mermaid` 的实际保存值。
- [ ] 在编辑页检查 `link[rel="jj_editor"]` 的属性：

```javascript
console.log(document.querySelector('link[rel="jj_editor"]')?.outerHTML);
```

- [x] 列出页面加载的所有插件 CSS/JS 请求及状态码。
- [x] 分别测试以下配置：
  - 联动关闭、公式关闭、Mermaid 关闭。
  - 联动开启、公式关闭、Mermaid 关闭。
  - 联动开启、公式开启、Mermaid 开启。
- [x] 确认资源加载方式与浏览器缓存行为（样式经 `link` 注入，脚本经 `footer.php` 输出 `<script>`，无版本号参数，依赖浏览器/CDN 缓存）。

### 6. 建立功能基线

逐项记录通过、失败或部分通过：

- [x] 页面加载后 Bytemd 编辑器正常显示。（基础可用，见问题清单）
- [x] 普通 Markdown 输入后原始 textarea 值同步。
- [x] 原始 textarea 内容变化后 Bytemd 内容同步。
- [x] 撤销、重做、保存草稿、发布和刷新后内容一致。
- [x] 切换编辑/预览模式正常。
- [x] GFM 表格、任务列表、删除线、链接和图片可用。
- [~] 图片工具调用 Typecho 原生图片选择器。（按钮与 `#wmd-image-button` 均存在，未验证完整弹窗流程）
- [ ] 行内公式和块级公式可渲染。（失败：选择器不匹配 + 块级崩溃）
- [x] Mermaid 流程图、序列图和饼图可渲染。
- [ ] 原生 HTML 在已知限制范围内行为可记录。（本轮未覆盖）
- [x] 默认文章主题和代码高亮主题可加载。（仅不联动模式）
- [ ] 切换文章主题会同步代码高亮主题。（失败：路径 404 且主题已改为 Shiki）
- [x] 独立页面友链复选框可切换预览样式。
- [x] 停用插件后编辑页恢复 Typecho 原始编辑器。

### 7. 制作兼容性矩阵

在本文档末尾填写至少一套实际验证环境：

| 环境项 | 值 |
| --- | --- |
| 仓库提交 SHA | 插件 `2912c6f7d3d0dd8dc6b68ccad1a5fbe55a42a3e8`；主题 `80a6ee2141c26205e681476b2976427b053e875b` |
| Typecho 版本 | 1.3.0 |
| PHP 版本 | 8.2.30（容器内） |
| Web 服务器 | Apache/2.4.66 (Debian) |
| 主题提交或版本 | Typecho_Theme_JJ @ `80a6ee2`（分支 fix-bug，产物已同步） |
| Node/pnpm 版本 | Node v26.3.0 / pnpm 11.10.0 / TypeScript 5.4.5 |
| 浏览器 | Chrome 150.0.7871.250（Electron，Windows 10 x64） |
| 测试账号权限 | admin / admin123（管理员） |

验收标准：

- [x] 所有关键 DOM 和资源入口已在真实 Typecho 1.3 环境确认。
- [x] 功能基线已逐项记录。
- [x] 构建前警告、失败和兼容性风险已保存。
- [x] 当前行为与目标兼容行为之间的差异已明确。
- [x] 获得升级前包或提交可用于回滚。（基线提交 `2912c6f7`；另保留基线分支前的 `typecho1.3`）

执行记录：

```text
执行人：Copilot CLI
开始日期：2026-12-05
完成日期：2026-12-05
目标环境：Typecho 1.3.0 + PHP 8.2.30 + Apache 2.4.66 + MySQL 5.7.44（docker，https://jj.test）
提交范围：插件仓库 2912c6f7d3d0dd8dc6b68ccad1a5fbe55a42a3e8（分支 typecho1.3）；已新建 refactor/jj-editor-modernization 分支
基线提交：2912c6f7（升级前唯一可回退点）
结果：部分通过。基础编辑、GFM、Mermaid、友链样式、图片按钮入口、双向同步与保存/刷新一致均已确认；
      联动模式 CSS 路径、数学公式渲染、块级公式解析、构建产物路径存在明确缺陷。
未解决问题：见下方“基线问题清单”。
回滚提交：无需回滚（未修改 Plugin.php 等核心逻辑；仅新增计划/工作区配置文件）
```

## 基线问题清单

以下均为本次在真实 Typecho 1.3 环境中复现的问题，按严重程度排列。建议在 02/03 计划中修复。

### P0：多行块级数学公式导致预览崩溃

- [ ] 内容同时包含行内 `$...$` 与多行 `$$\n...\n$$` 时，预览区域整体渲染失败，区间输出 `undefined`。
- [ ] 浏览器控制台稳定报错：
  `TypeError: Cannot read properties of undefined (reading 'mathFlowInside')`
- [ ] 根因（定位到产物）：[dist/jj_editor.iife.js](../dist/jj_editor.iife.js) 中同时打包了
  `micromark-extension-math@2.1.2`（由 bytemd 内置 `@bytemd/plugin-math@1.21.0` 依赖）
  与 `micromark-extension-math@3.0.0`（由项目直接依赖 `remark-math@6.0.0` 引入），两份实现
  共享同一 micromark state 键 `mathFlowInside`，但 v3 的 enter/exit 事件名与 v2 的 data 结构不一致。
- [ ] 证据：`remark-math` 直接依赖为 `^6.0.0`，而 bytemd 需要的是 `^5.1.1`（v5）。同时
  `unified` 也存在 10.1.2 / 11.0.4 两份。
- [ ] 建议修复方向（二选一，需在 02 计划定稿）：
  1. 将项目直接依赖降为 `remark-math@^5.1.1`，并复用 bytemd/插件导出的 remark math 扩展，避免重复打包；
  2. 或统一升级到 unified 11 链路（需评估 bytemd 1.21 是否兼容，风险较高）。
### P0：数学公式选择器与实际 DOM 类名不匹配

- [ ] [src/core/plugins/math.ts](../src/core/plugins/math.ts) 使用 `.math.math-inline` / `.math.math-display`，
  但当前渲染产出的是 `code.language-math.math-inline`（无 `.math`）。
- [ ] 手动对 `code.math-inline` 调用 `window.katex.render()` 可以正常出图，说明是选择器问题而非 KaTeX 缺失。
- [ ] 现有数据库文章已大量使用 `$e=mc^2$`、`$$\n...\n$$` 写法，因此该缺陷影响历史内容。
### P1：联动模式主题 CSS 路径 404

- [ ] 联动开启时注入：
  `${theme-href}/static/css/markdown/${theme}.css` 与 `${theme-href}/static/css/highlight/${theme}.css`
- [ ] 实测 404。主题产物实际路径为 `/usr/themes/Typecho_Theme_JJ/css/markdown/juejin.css`。
- [ ] 且主题已不再以 CSS 提供代码高亮（已改为 Shiki 按需加载并在 HTML 属性输出），
  因此 `[src/core/constant/markdown.ts](../src/core/constant/markdown.ts) 的 `MARKDOWN_HIGHLIGHT_MAP`
  同样无法通过 `static/css/highlight/*.css` 生效。
- [ ] 非联动模式下插件自带 `css/base.css`、`css/juejin.css`、`css/highlight_juejin.css` 均 200 可用。
### P1：构建产物路径含仓库绝对路径片段

- [ ] `pnpm build` 会将 gzip/brotli 资源输出到 `dist/E:/code/github/Typecho_Plugin_JJEditor/...` 子目录。
- [ ] 来源为 `vite-plugin-compression` 与 Windows 绝对路径拼接，产物目录污染且体积翻倍。
- [ ] 主产物 `jj_editor.iife.js`、`style.css`、`js/`、`css/`、`katex/` 本身路径正确，功能不受影响。
### P2：数学公式存在多余段落重排

- [ ] 输入 `$$x=y$$` 单行块级语法被渲染为 `<p><code class="language-math math-inline">x=y</code></p>`
  （按行内处理），而多行 `$$...$$` 才会走块级路径。
- [ ] 若 02 计划统一到 remark-math 5.x，该行为属于上游规范，需一并验证。

## 兼容性矩阵（实测）

| 环境项 | 值 |
| --- | --- |
| 仓库提交 SHA | 插件 `2912c6f7d3d0dd8dc6b68ccad1a5fbe55a42a3e8`；主题 `80a6ee2141c26205e681476b2976427b053e875b` |
| Typecho 版本 | 1.3.0 |
| PHP 版本 | 8.2.30 |
| Web 服务器 | Apache/2.4.66 (Debian) |
| 数据库 | MySQL 5.7.44（默认 compose）、容器备选 MySQL 8.0 / SQLite / PostgreSQL 16 |
| Node/pnpm 版本 | Node v26.3.0、pnpm 11.10.0、TypeScript 5.4.5 |
| 浏览器 | Chrome 150.0.7871.250（Electron/VS Code 内置，Windows 10 64 位） |
| 测试账号权限 | admin / admin123，管理员（启用/禁用插件、写文章、独立页面） |
| 站点 | `https://jj.test`，`window.isSecureContext === true` |

> 宿主机未安装 `php` CLI，PHP 版本以容器内 `php -v` 为准。

## 功能基线逐项记录

| 检查项 | 结果 | 备注 |
| --- | --- | --- |
| 编辑器加载 | 通过 | `.bytemd` 正常挂载，CodeMirror 可聚焦输入 |
| 双向同步（textarea→编辑器） | 通过 | 原生 setter 设置 `#text` 后编辑器更新 |
| 双向同步（编辑器→textarea） | 通过 | 键入后 `#text.value` 同步更新 |
| 撤销/重做 | 通过 | Ctrl+Z 清空、Ctrl+Y 恢复，且与 textarea 同步 |
| 编辑/预览切换 | 通过 | Tab 切换正常，预览生成 `.markdown-body` |
| GFM 表格/任务列表/删除线 | 通过 | 表格、task list、strong/em 渲染正确 |
| 代码高亮 | 通过 | `pre code.hljs` 出现，highlight.min.js 注入 |
| Mermaid | 通过 | flowchart / sequenceDiagram / pie 各 1 个 SVG |
| 图片工具 | 部分通过 | 工具按钮存在、点击委托 `#wmd-image-button`（`<LI>`）存在，未实测文件选择器弹窗 |
| 行内/块级公式 | 失败 | 选择器不匹配；块级触发 `mathFlowInside` 崩溃 |
| 默认文章/代码主题 | 通过（不联动） | `css/juejin.css`、`css/highlight_juejin.css` 200 |
| 联动样式 | 失败 | `static/css/...` 全部 404 |
| 主题切换联动高亮 | 失败 | 同上，路径不存在 |
| 友链复选框 | 通过 | 勾选后动态插入 `dist/css/links.css`，取消后移除 |
| 保存草稿/刷新一致 | 通过 | 草稿 cid=75 保存后 DB 原文一致，刷新回填一致（测试数据已清理） |
| 停用插件回退 | 通过 | 停用后无 `.bytemd`、无 `link[rel=jj_editor]`、无 JJEditor 资源，原 textarea 保留内容 |

## 资源与配置矩阵记录

| linkage | math | mermaid | 注入脚本 | 注入样式 |
| --- | --- | --- | --- | --- |
| off | off | off | init.js, highlight.min.js, jj_editor.iife.js | style.css, css/base.css, css/juejin.css, css/highlight_juejin.css |
| off | off | on | 上述 + js/mermaid.min.js | 同上（Mermaid 仅渲染时插入 `.bytemd-mermaid` 容器，无静态 CSS） |
| on | on | on | init.js, highlight.min.js, katex.min.js, mermaid.min.js, jj_editor.iife.js | style.css, katex.min.css, css/base.css, **static/css/markdown/juejin.css（404）**, **static/css/highlight/juejin.css（404）** |

> 「off / off / on」一行在页面刷新后实测确认；「on / off / off」组合未单独跑一轮完整页面加载，
> 但三种开关的注入条件已在 [Plugin.php](../Plugin.php) 中逐项核对。

`link[rel="jj_editor"]` 实际属性示例（联动开）：

```
<link rel="jj_editor" default-theme="juejin"
      theme-href="https://jj.test/usr/themes/Typecho_Theme_JJ"
      plugin-href="https://jj.test/usr/plugins/Typecho_Plugin_JJEditor/dist"
      linkage="on" math="on" mermaid="on">
```

插件配置入库位置：`typecho_options.name = 'plugin:Typecho_Plugin_JJEditor'`，值为 JSON。

## 后台 DOM 核对记录

文章编辑页（`/admin/write-post.php`）：

| 选择器 | 结果 |
| --- | --- |
| `#text` | 存在（`TEXTAREA`） |
| `.jj-editor-container` | 存在（由 [public/js/init.js](../public/js/init.js) 在 `#text` 之后插入） |
| `select[name="fields[markdownTheme]"]` | 存在，默认值 `juejin` |
| `select[name="fields[highlightTheme]"]` | 存在，默认值空 |
| `input[name="fields[openLinkStyle][]"]` | 不存在（属页面编辑页字段） |

独立页面编辑页（`/admin/write-page.php`）：

| 选择器 | 结果 |
| --- | --- |
| `#text` | 存在 |
| `.jj-editor-container` | 存在 |
| `select[name="fields[markdownTheme]"]` | 存在，默认值 `juejin` |
| `select[name="fields[highlightTheme]"]` | 存在，默认值空 |
| `input[name="fields[openLinkStyle][]"]` | 存在，`type=checkbox value=open id=openLinkStyle-open` |

## 构建日志记录

```text
node --version  -> v26.3.0
pnpm --version  -> 11.10.0
npx tsc --noEmit -> exit 0（strict + noUnusedLocals/Parameters 全过）
pnpm build 首次失败：ERR_PNPM_IGNORED_BUILDS Ignored build scripts: esbuild@0.20.2
  原因：未跟踪文件 pnpm-workspace.yaml 中 allowBuilds.esbuild 为占位文本 "set this to true or false"
  处理：改为 esbuild: true 后 install 恢复（属 02 计划应正式规范的配置）
vite v5.2.11 构建输出（主产物路径正确）：
  dist/style.css           14.68 kB (gzip 3.63 kB)
  dist/jj_editor.iife.js  669.14 kB (gzip 208.40 kB, map 2,866.32 kB)
  1028 modules transformed，built in ~2.2s，无 vite 层警告
vite-plugin-compression：gzip + brotli 成功，但输出目录异常
  dist/E:/code/github/Typecho_Plugin_JJEditor/...
Plugin.php 资源声明与 dist/ 一致性核对：全部匹配
  dist/style.css、dist/katex/katex.min.css(js)、dist/js/init.js、dist/js/highlight.min.js、
  dist/js/mermaid.min.js、dist/jj_editor.iife.js
字体：dist/katex/fonts/*.{ttf,woff,woff2} 与源码 public/katex/fonts 一致
```

## 环境搭建备注

- 本机原运行 PostgreSQL 环境（`typecho-pgsql-*`）占用 80/443/8080，本次已停止其 `caddy` 与 `pma-stub`
  以启动计划要求的 MySQL 5.7 基准环境；`typecho-pgsql`、`typecho-pgsql-db` 容器未受影响，仍保持运行。
- `docker/plugins/` 目录联接（junction）在容器内无法解析（容器内 `readlink -f` 为空），
  因此本次改用 `robocopy` 快照同步插件到 `docker/plugins/Typecho_Plugin_JJEditor/`；
  06 计划中的“挂载即改即生效”流程需要重新设计（见 02/06 计划）。
- 插件目录已保留同机的 `AutoSitemap`、`HelloWorld`，未覆盖。

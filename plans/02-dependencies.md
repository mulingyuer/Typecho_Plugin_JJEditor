# 计划 02：构建与依赖升级

## 目标

升级并锁定构建工具和前端依赖，在升级前先建立兼容边界，再逐批验证。

## 前置条件

- 已完成[计划 01](01-baseline.md)。
- 当前仓库可在干净环境执行。
- 已记录升级前构建产物和警告。

## 具体步骤

### 1. 审计现有依赖

- [ ] 运行依赖审计：

```powershell
pnpm list --depth=0
pnpm audit
pnpm outdated
```

- [ ] 对比 [package.json](../package.json) 与 pnpm lockfile。
- [ ] 将依赖按下面分组：
  - 构建工具：Vite、TypeScript、Sass、cross-env、vite-plugin-compression、ts-node。
  - 编辑器：Bytemd、Svelte、GFM、medium zoom。
  - 渲染：Highlight.js、KaTeX、Mermaid、remark/rehype。
- [ ] 对存在重大版本变更的包逐包记录迁移项，不直接一次性升级。

### 2. 先升级构建工具

- [ ] 升级并锁定 Vite、TypeScript、Sass 和压缩插件。
- [ ] 保持 [vite.config.ts](../vite.config.ts) 初始行为不变：
  - IIFE 输出。
  - `dist/jj_editor.iife.js` 主入口。
  - `dist/style.css` 样式入口。
  - gzip/brotli 生产压缩。
  - sourcemap 保留。
- [ ] 修复所有构建配置类型错误。
- [ ] 验证：

```powershell
pnpm install --frozen-lockfile
pnpm build
```

- [ ] 若失败，只修构建工具/配置，不同时升级其他依赖。

### 3. 升级 TypeScript 与核心类型

- [ ] 启用严格类型检查所需的最小配置调整。
- [ ] 移除或替换源代码中的 `@ts-nocheck`：
  - [src/core/plugins/highlight.ts](../src/core/plugins/highlight.ts)
  - [src/core/plugins/math.ts](../src/core/plugins/math.ts)
  - [src/core/plugins/mermaid.ts](../src/core/plugins/mermaid.ts)
- [ ] 在 [src/core/types.ts](../src/core/types.ts) 补充完整插件、viewer effect 和配置类型。
- [ ] 保持 [tsconfig.json](../tsconfig.json) 的构建模式兼容。
- [ ] 验证：

```powershell
pnpm exec tsc --noEmit
pnpm build
```

### 4. 分批升级 Bytemd 与插件

- [ ] 第一批升级 Bytemd 与 Svelte，并确认编辑器构造 API。
- [ ] 核对以下导入是否仍存在：
  - `bytemd/dist/index.css`
  - `bytemd/locales/zh_Hans.json`
  - `EditorProps`
- [ ] 第二批升级 GFM、medium zoom 和其他官方插件。
- [ ] 第三批升级自定义插件及实现。
- [ ] 每一批完成后立即构建并在 Typecho 测试站打开编辑页。
- [ ] 禁止未验证任何新的重大版本直接进入正式包。

### 5. 处理渲染依赖

- [ ] 升级 Highlight.js，并检查 `highlightElement` API。
- [ ] 升级 KaTeX，核对浏览器全局变量、CSS 和字体路径。
- [ ] 升级 Mermaid，核对 `initialize`、`render` 和容器 API。
- [ ] 核对 remark/rehype 插件在新版 Bytemd 中的注册方式。
- [ ] 保持 [Plugin.php](../Plugin.php) 中可选资源加载开关的默认关闭行为。

### 6. 清理构建产物与脚本

- [ ] 删除未使用的依赖和重复包。
- [ ] 更新构建脚本，确保：
  - 开发构建可监听。
  - 生产构建包含压缩。
  - 打包脚本只打包发布所需文件。
- [ ] 核对包脚本是否仍按 [buildCommand/zip.ts](../buildCommand/zip.ts) 正常生成压缩包。
- [ ] 执行：

```powershell
pnpm build
pnpm build-zip
```

- [ ] 不提交临时构建日志和本地压缩包。

### 7. 依赖升级回滚策略

- [ ] 每批升级后提交独立 commit，便于逐批回滚。
- [ ] 发生重大迁移时保留旧版本依赖作为对照提交。
- [ ] 不修改文章数据或 PHP 配置作为回退手段。

验收标准：

- [ ] 干净环境执行 `pnpm install --frozen-lockfile` 成功。
- [ ] `pnpm build` 成功且警告已逐项处理或记录。
- [ ] `pnpm build-zip` 成功。
- [ ] 旧资源路径和新构建产物一致。
- [ ] 不存在未确认的运行时全局变量缺失。
- [ ] 编辑器、公式、Mermaid 和高亮在测试站至少完成最小加载验证。

执行记录：

```text
执行人：Copilot CLI
开始日期：2026-12-05
完成日期：2026-12-05
升级前版本：
  vite 5.2.11 / typescript 5.4.5 / svelte 4.2.15 / sass 1.76.0
  archiver 6.0.2 / cross-env 7.0.3 / ts-node 10.9.2
  bytemd 1.21.0 / @bytemd/plugin-* 1.21.0
  highlight.js 11.9.0 / katex 0.16.10 / remark-math 6.0.0
  public runtime：highlight 11.8.0 / katex 0.16.8 / mermaid 10.4.0
升级后版本：
  vite 8.4.1 / typescript 7.0.2 / svelte 5.60.2 /sass 1.108.2
  archiver 8.0.0 / cross-env 10.1.0（ts-node、vite-plugin-compression 已移除）
  bytemd 1.22.0 / @bytemd/plugin-* 1.22.0
  highlight.js 11.12.0 / katex 0.16.47 / remark-math 5.1.1 / mermaid 10.9.8（devDeps 类型来源）
  public runtime 已与依赖版本对齐
重大迁移项：
  1. Vite 8 改用 rolldown，CSS 产物名由 style.css 变为 jj_editor.css；
     通过 rollupOptions.output.assetFileNames 固定回 style.css，Plugin.php 未改。
  2. vite-plugin-compression 的 mtimeCache 为模块级共享，同一进程注册两个实例时
     后者命中缓存整体跳过，Vite 8 下 gzip 完全不产出；改为新增
     buildCommand/compress.ts 单实例串行产出 gzip + brotli。
  3. define 中的 "process.env": JSON.stringify(process.env) 在 Vite 8 下未被替换，
     产物残留 process.env.NODE_ENV 导致浏览器报
     ReferenceError: process is not defined；改为仅替换 NODE_ENV。
  4. ts-node 10.9.2 与 typescript 7 不兼容（读取 TS 内部 API 报错）；
     build-zip 改用 Node 26 原生 --experimental-strip-types。
  5. archiver 8 改为纯 ESM 命名导出（无 default），改用 ZipArchive 类。
  6. katex 0.16.21/0.16.47 自带类型与 @types/katex 冲突且缺命名空间，
     改用 katex 官方类型（KatexOptions + 默认导出）。
  7. remark-math 6.0.0（micromark-extension-math v3）与 @bytemd/plugin-math
     的 remark-math 5.1.1（v2）双份打包，是 01 基线 P0 公式崩溃根因；
     降级为 5.1.1 后 micromark-extension-math 单一版本。
  8. highlight.js 11 不再提供预构建 highlight.min.js，改由官方 CDN
    cdnjs 11.12.0 获取并与依赖版本对齐。
构建警告：
  - Vite 配置原生加载器曾提示无扩展名导入，已改为 ./buildCommand/compress.js。
  - pnpm 11 不再读取 package.json 的 pnpm.overrides，已迁移到 pnpm-workspace.yaml。
  - 最终构建无警告、无 error。
回滚提交：
  基线 2912c6f7（升级前唯一回退点）
  分批提交：6c7ef5a（配置）-> f86dcac（构建工具链）-> f1af57e（类型）-> b8e8fce（渲染依赖）
验收结果：通过
  - pnpm install --frozen-lockfile 通过（干净环境）
  - pnpm exec tsc --noEmit 通过（含 buildCommand 与 vite.config.ts）
  - pnpm build 通过：style.css / jj_editor.iife.js / gzip 29 / brotli 29
  - pnpm build-zip 通过：6.02 MB，顶层 Plugin.php + dist/
  - Plugin.php 声明的 7 个资源路径全部存在，dist 与 public 静态 runtime 哈希一致
  - 浏览器端 process 引用已消除，Typecho 1.3 文章编辑页无 pageError
  - 默认配置（linkage/math/mermaid 全关）与全开配置均实测加载正常：
    hljs / katex / mermaid 全局变量按开关注入
  - 公式渲染恢复：行内 $...$ 与多行 aligned 块级均出图（P0 已解决）
  - Mermaid 流程图 / 时序图 / 饼图渲染成功
  - GFM 表格、任务列表、删除线、代码高亮正常
  - 保存草稿（cid=76）成功且内容与编辑器一致，测试数据已清理
  - pnpm audit 由 1 critical + 3 high 降至 3 low（均为传递依赖构建期低风险）
未完成/遗留：
  - 3 个 low 级传递依赖告警未消除（diff、katex prototype pollution、minimatch），
    属构建期/无副作用路径，记录在案不做过度 override。
  - 01 基线 P1「联动模式静态 CSS 路径 404」与 P0「选择器 .math.math-inline 不匹配」
    属计划 03/04 处理范围，本计划未改动联动路径逻辑。
  - 插件容器挂载仍用 robocopy 快照（junction 在容器内不可解析），
    挂载即改即生效流程需在第 06 计划重新设计。
```

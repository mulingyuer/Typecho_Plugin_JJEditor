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
执行人：
开始日期：
完成日期：
升级前版本：
升级后版本：
重大迁移项：
构建警告：
回滚提交：
验收结果：
```

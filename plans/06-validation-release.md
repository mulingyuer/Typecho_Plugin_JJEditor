# 计划 06：测试、性能、打包与发布

## 目标

建立可重复验证、性能检查、打包、发布和回滚流程。

## 前置条件

- 已完成计划 01 至计划 05。
- 依赖升级和 Typecho 兼容修复通过。
- 测试站点可重新安装插件。
- 主题仓库 Docker 环境可启动且可切换数据库。

## 具体步骤

### 1. 建立自动化与手动测试

- [ ] 在仓库中选择轻量测试运行方式，不引入无法维护的全套框架。
- [ ] 优先覆盖纯逻辑：
  - 配置解析。
  - 主题映射。
  - 编辑页 URL 判断。
  - 可选资源选择。
  - textarea 同步防递归。
- [ ] 若使用浏览器测试，仅覆盖核心用户链路，不重复手工验证全部样式。
- [ ] 将运行命令写入 [package.json](../package.json)。

最小可执行命令：

```powershell
pnpm install --frozen-lockfile
pnpm exec tsc --noEmit
pnpm build
pnpm build-zip
```

### 2. 建立测试矩阵

在测试站逐项执行：

- [ ] 文章编辑页加载。
- [ ] 独立页面编辑页加载。
- [ ] 草稿保存。
- [ ] 正式发布。
- [ ] 草稿恢复。
- [ ] 插件停用和重新启用。
- [ ] 联动开启和关闭。
- [ ] 数学公式开启和关闭。
- [ ] Mermaid 开启和关闭。
- [ ] 友链样式开启和关闭。
- [ ] 文件未缓存和已缓存两种加载状态。
- [ ] `404` 可选资源回退。

优先使用主题仓库的 Docker 环境执行以下数据库矩阵：

- [ ] MySQL 5.7：默认基线环境。
- [ ] MySQL 8.0：切换后验证后台加载、草稿保存和文章发布。
- [ ] SQLite：验证插件和主题在单容器环境中的加载与保存。
- [ ] PostgreSQL 16：验证表单、自定义字段和富文本保存。

切换数据库前先使用主题仓库当前运行环境执行：

```powershell
docker compose down
```

随后按对应覆盖文件启动。切换后确认：

```powershell
docker compose ps
docker compose logs --tail=100 typecho
```

浏览器覆盖：

- [ ] Chrome 最新版。
- [ ] Edge 最新版。
- [ ] Firefox 最新版。
- [ ] 至少一次移动端后台排查。

### 3. 性能检查

- [ ] 在浏览器 Network 面板记录首次进入编辑页的资源数量和字节数。
- [ ] 对比公式关闭和开启的请求差异。
- [ ] 对比 Mermaid 关闭和开启的请求差异。
- [ ] 对比联动关闭和开启的请求差异。
- [ ] 检查是否重复加载同一路径。
- [ ] 检查是否重复创建主题 `<link>`。
- [ ] 检查首次预览和重复切换预览的耗时。
- [ ] 如需打包拆分，先确保主编辑器可在无公式/Mermaid 时加载。

性能目标：

```text
普通 Markdown 默认配置无 KaTeX/Mermaid 重资源加载。
主编辑器脚本、样式和字体无重复请求。
主题切换不重新创建编辑器实例。
切换预览不重复渲染已处理公式或图表。
控制台无未处理异常。
```

### 4. 缓存与资源校验

- [ ] 在资源 URL 中评估版本查询参数或文件哈希策略。
- [ ] 确认升级后浏览器不会持续加载旧 IIFE 或 CSS。
- [ ] 更新 [README.md](../README.md) 中缓存清理说明。
- [ ] 检查 gzip 和 brotli 资源的命名和服务器支持。
- [ ] 确保缺少压缩资源时浏览器可回退到普通文件。
- [ ] 在发布包中列出实际产物和大小。

### 5. 打包前检查

- [ ] 确认 [Plugin.php](../Plugin.php) 指向的所有资源都存在。
- [ ] 确认压缩包根目录为插件目录名，不包含仓库根无关文件。
- [ ] 确认不包含：
  - `.git`
  - `.github`
  - `.vscode`
  - `node_modules`
  - 临时测试文件
  - 本地构建日志
- [ ] 更新插件版本号：
  - [Plugin.php](../Plugin.php) 中 `@version`
  - [README.md](../README.md) 中的版本说明或发布说明
- [ ] 更新依赖、最低环境和升级说明。

### 6. 发布包制作

- [ ] 在干净分支执行：

```powershell
git --no-pager status --short
pnpm install --frozen-lockfile
pnpm build
pnpm build-zip
Get-ChildItem -Recurse dist
Get-ChildItem *.zip
```

- [ ] 解压发布包到空目录。
- [ ] 在空目录核对目录结构：

```text
Typecho_Plugin_JJEditor/
  Plugin.php
  dist/
  README.md
```

- [ ] 将发布包安装到独立测试站，不直接覆盖开发站点。
- [ ] 优先把发布包安装到主题仓库 `docker/plugins/`，然后在容器中启用：

```powershell
Set-Location E:\code\github\Typecho_Theme_JJ\docker
Get-ChildItem .\plugins
docker compose exec typecho ls /app/usr/plugins
docker compose restart typecho
```
- [ ] 启用插件并执行最小回归：
  - 编辑页加载。
  - 输入和保存。
  - 公式或 Mermaid 至少一个可选功能。
  - 停用插件。

### 7. 发布记录

- [ ] 记录发布版本和提交 SHA。
- [ ] 记录构建 Node/pnpm/Typecho/PHP 环境。
- [ ] 保存发布包哈希：

```powershell
Get-FileHash .\*.zip -Algorithm SHA256
```

- [ ] 保存构建日志、测试结果和已知限制。
- [ ] 将发布说明拆分为：
  - 新增。
  - 修复。
  - 兼容性变更。
  - 升级说明。
  - 已知问题。

### 8. 回滚流程

发现严重问题时按顺序执行：

- [ ] 停用插件。
- [ ] 恢复上一完整发布包并重新启用。
- [ ] 清理浏览器缓存和插件资源缓存。
- [ ] 确认文章数据和 Markdown 内容未变化。
- [ ] 若问题只影响可选功能，先关闭公式、Mermaid 或主题联动。
- [ ] 不通过修改站点数据库字段修复编辑器故障。
- [ ] 记录回滚版本、原因和复现步骤。

验收标准：

- [ ] 所有最小构建命令在干净环境通过。
- [ ] 测试矩阵全部通过或未通过项有明确计划。
- [ ] 发布包在空目录解压后结构完整。
- [ ] 发布包可安装到独立 Typecho 1.3 测试站。
- [ ] 安装后编辑、保存、草稿和发布正常。
- [ ] 缓存或压缩资源失效时有普通资源回退。
- [ ] 发布记录和回滚包可定位。

执行记录：

```text
执行人：
开始日期：
完成日期：
发布版本：
提交 SHA：
包文件：
SHA256：
测试环境：
已知问题：
回滚版本：
验收结果：
```

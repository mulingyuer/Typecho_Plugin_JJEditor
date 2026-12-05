# JJEditor 插件重构执行计划

## 1. 项目目标

在不破坏现有文章 Markdown 内容和后台编辑体验的前提下，完成以下目标：

- 升级可维护的构建工具链与前端依赖。
- 验证并修复 Typecho 1.3 后台兼容性。
- 明确 Shiki 与编辑器预览的职责和回退方案。
- 修复编辑器、主题联动、数学公式、Mermaid 和资源加载问题。
- 建立可重复的构建、测试、打包和回滚流程。

## 2. 计划拆分

执行计划按依赖关系拆分为六份独立文档：

1. [基线盘点与兼容性清单](plans/01-baseline.md)
2. [构建与依赖升级](plans/02-dependencies.md)
3. [Typecho 1.3 兼容性修复](plans/03-typecho-compatibility.md)
4. [代码高亮与主题联动重构](plans/04-highlighting-theme.md)
5. [编辑器功能与状态修复](plans/05-editor-features.md)
6. [测试、性能、打包与发布](plans/06-validation-release.md)

## 3. 执行顺序

严格按以下顺序执行：

```text
01 基线盘点
  -> 02 依赖升级
  -> 03 Typecho 兼容性修复
  -> 04 高亮与主题联动
  -> 05 编辑器功能修复
  -> 06 测试与发布
```

其中：

- 01 是升级前证据和回退基线，不允许跳过。
- 02 完成后必须能在干净环境成功构建。
- 03 和 04 可以并行设计，但编码顺序建议先完成 03。
- 05 必须覆盖 03 的 DOM 与资源改动。
- 06 是每个阶段合并前的集中验证；阶段完成后不可直接跳过。

基线、兼容性、主题联动和发布验证统一优先使用
[Typecho_Theme_JJ](../Typecho_Theme_JJ) 仓库中的 Docker Compose 环境：

- 默认 Typecho 1.3.0、PHP 8.2、Apache、MySQL 5.7。
- 可切换 MySQL 8.0、SQLite 和 PostgreSQL 16。
- 主题构建产物挂载到容器中的 `/app/usr/themes/Typecho_Theme_JJ`。
- 插件挂载到容器中的 `/app/usr/plugins`。
- 本地站点为 `https://jj.test`。

## 4. 入口文件与关键改动区

| 区域 | 文件 |
| --- | --- |
| 后台 PHP 注入与配置 | [Plugin.php](Plugin.php) |
| 构建入口 | [src/main.ts](src/main.ts) |
| 编辑器核心 | [src/core/index.ts](src/core/index.ts) |
| 编辑器类型 | [src/core/types.ts](src/core/types.ts) |
| 高亮插件 | [src/core/plugins/highlight.ts](src/core/plugins/highlight.ts) |
| 图片插件 | [src/core/plugins/image.ts](src/core/plugins/image.ts) |
| 数学公式插件 | [src/core/plugins/math.ts](src/core/plugins/math.ts) |
| Mermaid 插件 | [src/core/plugins/mermaid.ts](src/core/plugins/mermaid.ts) |
| Markdown 常量 | [src/core/constant/markdown.ts](src/core/constant/markdown.ts) |
| 中文文案 | [src/core/language/zh.ts](src/core/language/zh.ts) |
| 编辑器样式入口 | [src/styles/editor.scss](src/styles/editor.scss) |
| 重置样式 | [src/styles/reset.scss](src/styles/reset.scss) |
| 构建配置 | [vite.config.ts](vite.config.ts) |
| TS 配置 | [tsconfig.json](tsconfig.json) |
| 包与脚本 | [package.json](package.json) |
| 发布说明 | [README.md](README.md) |

## 5. 必须保留的兼容行为

除非在单份计划中明确批准变更，不得修改以下行为：

- 插件停用后不继续注入编辑器资源。
- 后台非编辑页不创建 JJEditor 实例。
- 原始 `textarea#text` 的内容必须继续作为表单提交值。
- 默认主题保持 `juejin`。
- 联动关闭时使用插件内置文章和代码高亮 CSS。
- 联动开启时读取现有主题与代码高亮字段。
- 数学公式和 Mermaid 默认关闭。
- 友链样式自定义字段保持可选。
- GFM、图片、公式和 Mermaid 操作在旧配置下继续可用。
- 不修改文章数据库字段和已保存 Markdown 格式。

## 6. 暂停与升级规则

出现以下情况时停止并回到最近已通过的阶段：

- `pnpm build` 在干净环境失败且无法确定根因。
- Typecho 后台出现未处理 JS/PHP 异常。
- 保存草稿或发布文章后 Markdown 内容发生变化。
- 新版依赖替换了编辑器 API 且没有明确兼容层。
- Shiki 主题产物结构无法在当前主题仓库中确认。
- 可选公式或 Mermaid 加载影响普通 Markdown 编辑。

禁止跳过兼容性修复直接发布。禁止在站点目录直接手工修改构建产物后作为发布结果。

## 7. 全局验收标准

只有同时满足以下条件，重构才视为完成：

- `pnpm install --frozen-lockfile` 可重复安装。
- `pnpm build` 在干净环境通过。
- Typecho 1.3 后台文章页和独立页面可加载、保存、发布和切换草稿。
- 原始 textarea 与 Bytemd 双向同步，且刷新后内容一致。
- 联动关闭和开启模式均有可用预览回退。
- Shiki 主题变化不影响插件基础编辑能力。
- 数学公式、Mermaid 和图片等可选功能关闭时不加载重资源。
- 发布包包含完整脚本、样式、压缩资源和版本说明。
- 每份计划中的验收清单全部通过。

## 8. 完成记录

开始执行前复制以下模板到对应计划末尾：

```text
执行人：
开始日期：
目标环境：
提交范围：
遇到的问题：
回滚提交：
验收结果：
未完成项：
```

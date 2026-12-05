# 代码格式化和检测方案

## 目标

参考 `E:\code\github\Typecho_Theme_JJ` 的工具链，统一使用 oxc 系列处理本插件项目的格式化和静态检测；移除 Prettier 的遗留配置，保持构建、发布和运行行为不变。

## 范围

- 新增/调整开发依赖：`oxlint`、`oxfmt`。
- 新增项目级 `.oxlintrc.json`，规则和忽略范围与主题项目保持一致，并补充本插件独有的忽略目录。
- 删除 `.prettierrc.json`。
- 在 `package.json` 增加 `lint`、`lint:fix`、`format`、`format:check`、`check`、`fix` 脚本。
- 保留现有 `typecheck`、`build`、`verify`、`release` 等脚本及语义。
- 更新开发文档中的常用命令。
- 不在迁移中改动业务逻辑、资源产物和插件版本号。

## 迁移原则

1. 先新增检测能力，再格式化文件，避免一次性引入难以审查的业务改动。
2. `oxlint` 只作为发现问题的工具，迁移阶段优先修复可确认的问题；对无法安全自动修复或需要重构语义的规则，先记录并逐项评估，不使用宽泛的全局禁用。
3. `oxfmt --write .` 只格式化可维护源码，不格式化 `dist/`、`public/`、`node_modules/` 等第三方或构建产物。
4. 格式化后的 diff 必须按文件和功能审查，确认没有由换行或引号变化引起的逻辑差异。
5. 业务逻辑不随工具迁移重构；如迁移过程暴露出既有问题，单独列入后续任务。

## 参考配置

主题项目当前使用：

- `oxlint`：静态检测。
- `oxfmt`：格式化。
- `lint:fix`：自动修复可修复的 lint 问题。
- `format`：写入格式化结果。
- `format:check`：只检查格式，不修改文件。
- `check`：并行执行 `lint` 和 `format:check`。
- `fix`：依次执行自动修复和全量格式化。

本插件的脚本建议与主题项目一致：

```json
{
	"lint": "oxlint",
	"lint:fix": "oxlint --fix",
	"format": "oxfmt --write .",
	"format:check": "oxfmt --check .",
	"check": "run-p lint format:check",
	"fix": "run-s lint:fix format"
}
```

`.oxlintrc.json` 的基础规则可沿用主题项目：

```json
{
	"ignorePatterns": ["dist/", "public/", "node_modules/", ".git/", "release/"],
	"env": {
		"browser": true,
		"es2022": true,
		"node": true
	},
	"plugins": ["typescript", "import"],
	"categories": {
		"correctness": "warn",
		"suspicious": "warn",
		"perf": "warn"
	},
	"rules": {
		"import/no-unassigned-import": "off"
	}
}
```

注：如果实际版本的 oxlint schema 对插件名或规则支持情况不同，以命令验证后的配置为准；不增加未验证的规则。

## 推荐依赖版本

优先复用主题项目已验证的版本：

- `oxfmt: ^0.68.0`
- `oxlint: ^1.83.0`

执行前应先检查本地/仓库是否已有更新版本或更合适的兼容版本，再写入依赖：

```bash
pnpm add -D oxfmt oxlint
```

若需要锁定主题项目对应版本，使用：

```bash
pnpm add -D oxfmt@^0.68.0 oxlint@^1.83.0
```

## 执行步骤

### 1. 准备分支和基线

- 基于当前分支创建独立迁移分支。
- 提交或暂存迁移前已有改动，避免把迁移 diff 与用户改动混在一起。
- 先记录迁移基线：
  - `pnpm typecheck`
  - `pnpm build`
  - `pnpm verify`
- 确认基线通过后再开始迁移。

### 2. 安装工具并更新脚本

- 安装 `oxfmt` 和 `oxlint`。
- 在 `package.json` 增加上述脚本。
- 新增 `.oxlintrc.json`。
- 删除 `.prettierrc.json`。
- 删除或清理由旧工具遗留的 VS Code 配置、依赖和脚本；先搜索确定实际引用，不做盲目删除。
- 如 pnpm workspace 或 CI 使用缓存，确保锁文件随依赖变化一起更新。

### 3. 初次检测

依次执行：

```bash
pnpm lint
pnpm format:check
```

记录首次未通过项，按下列方式处理：

- 格式问题：运行 `pnpm format`。
- 可安全自动修复的 lint 问题：运行 `pnpm lint:fix`。
- 需要人工判断的问题：逐项修复或在配置中增加最小范围的例外，不使用全库关闭。

### 4. 全量格式化

执行：

```bash
pnpm format
```

随后检查生成结果：

- `dist/`、`public/`、`release/` 未被格式化或被意外改动。
- TypeScript、Sass、JSON、Markdown 等受 oxfmt 支持的文件按预期变化。
- 换行符统一为 LF，保留必要的制表符缩进和尾随逗号策略。

若格式化后 diff 中出现大量非目标文件变化，停止并评估 oxfmt 覆盖范围和配置，而不是继续叠加改动。

### 5. 修复和复检

依次执行：

```bash
pnpm lint
pnpm format:check
pnpm typecheck
pnpm build
pnpm verify
```

生产构建后检查：

- `dist/` 的固定入口 `dist/jj_editor.js` 和 `dist/style.css` 仍然存在。
- 动态语言、主题和可选功能 chunk 未丢失。
- `Plugin.php` 中引用的资源路径不变。
- 发布包结构和压缩资源行为未改变。

### 6. 更新 CI

需要时在 `.github/workflows/release.yml` 的构建步骤中加入检查：

```yaml
- name: Check lint and formatting
  run: pnpm check
```

要求：

- CI 在构建前执行，格式或 lint 未通过时直接阻断发布。
- 保持 `pnpm install --frozen-lockfile`，确保锁文件和依赖一致。
- 不修改现有版本一致性检查、zip 校验和 Release 发布逻辑。

## 验收标准

迁移完成必须满足：

- [ ] 不再包含 `.prettierrc.json` 或其他有效的旧 Prettier 配置。
- [ ] `oxfmt`、`oxlint` 已写入开发依赖并由 pnpm 锁文件记录。
- [ ] `pnpm lint` 无错误；警告需逐项说明或在配置中合理处理。
- [ ] `pnpm format:check` 全量通过。
- [ ] `pnpm check` 同时通过 lint 和格式检查。
- [ ] `pnpm typecheck`、`pnpm build`、`pnpm verify` 均通过。
- [ ] `dist/` 可正常生成，且业务资源引用和构建产物结构保持不变。
- [ ] `pnpm build-zip` 可生成符合顶层目录约束的发布包。
- [ ] 格式化和工具迁移未引入任何 JavaScript/TypeScript/Sass 运行逻辑变化。
- [ ] README 中已记录或确认已更新相应开发命令。
- [ ] Git diff 不包含无关依赖升级、版本号变化或构建产物误改。

## 回滚方案

- 未提交时：恢复本次迁移涉及的配置、脚本、依赖和格式化文件；保留用户迁移前已有改动。
- 已提交但需回滚：回退迁移提交；恢复原 Prettier 配置，并执行 `pnpm install --frozen-lockfile` 确认依赖树一致。
- 若仅需回滚格式结果：基于迁移前提交恢复源码格式，但保留可独立使用的 oxc 检查配置，以降低回退成本。

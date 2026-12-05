/*
 * @Author: mulingyuer
 * @Date: 2026-12-05
 * @LastEditTime: 2026-12-05
 * @LastEditors: mulingyuer
 * @Description: 将 package.json 的版本号同步到 Plugin.php 与 README.md
 * @FilePath: /Typecho_Plugin_JJEditor/buildCommand/updateVersion.ts
 * 怎么可能会有bug！！！
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentFilename = fileURLToPath(import.meta.url);
const currentDirname = dirname(currentFilename);
/** 仓库根目录 */
const rootPath = resolve(currentDirname, "../");

interface PackageData {
	version?: unknown;
}

/** 语义化版本：允许预发布/构建元数据，拒绝空值与非法格式 */
const SEMVER_REG = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

function fail(message: string, detail?: unknown): never {
	console.error(`🔴：${message}`, detail ?? "");
	process.exit(1);
}

/** 读取文本文件（剥离 BOM），缺失或读取失败时直接失败 */
function readFile(path: string, label: string): string {
	if (!existsSync(path)) {
		fail(`未找到${label}：${path}`);
	}
	try {
		return readFileSync(path, "utf-8").replace(/^\uFEFF/, "");
	} catch (error) {
		fail(`读取${label}失败`, error);
	}
}

function writeFile(path: string, label: string, content: string): void {
	try {
		writeFileSync(path, content, "utf-8");
	} catch (error) {
		fail(`写入${label}失败`, error);
	}
}

/** Plugin.php 的 @version */
const PLUGIN_VERSION_REG = /(@version\s+)([0-9A-Za-z.+-]+)/;

/** README.md 版本表的「当前版本」行 */
const README_VERSION_REG = /(\|\s*当前版本\s*\|\s*)([0-9A-Za-z.+-]+)(\s*\|)/;

interface VersionTargets {
	packageVersion: string;
	pluginContent: string;
	readmeContent: string;
}

/** 一次性读入三个版本位置，避免同一文件重复 IO */
function loadTargets(): VersionTargets {
	const packagePath = resolve(rootPath, "package.json");
	if (!existsSync(packagePath)) {
		fail("未找到 package.json");
	}

	let data: PackageData;
	try {
		data = JSON.parse(readFile(packagePath, "package.json")) as PackageData;
	} catch (error) {
		fail("解析 package.json 失败", error);
	}

	const packageVersion = typeof data.version === "string" ? data.version.trim() : "";
	if (!SEMVER_REG.test(packageVersion)) {
		fail(`package.json 中的版本号无效或为空：${JSON.stringify(data.version)}`);
	}

	return {
		packageVersion,
		pluginContent: readFile(resolve(rootPath, "src/Plugin.php"), "src/Plugin.php"),
		readmeContent: readFile(resolve(rootPath, "README.md"), "README.md")
	};
}

/** 确认三个目标都含有可替换字段，缺失即非零退出 */
function assertReplaceable(targets: VersionTargets): void {
	if (!PLUGIN_VERSION_REG.test(targets.pluginContent)) {
		fail("Plugin.php 中未找到可替换的 @version 字段");
	}
	if (!README_VERSION_REG.test(targets.readmeContent)) {
		fail("README.md 中未找到「当前版本」表格项");
	}
}

/** 替换后的内容，便于校验与写入复用 */
function applyVersions(targets: VersionTargets): { plugin: string; readme: string } {
	assertReplaceable(targets);
	return {
		plugin: targets.pluginContent.replace(PLUGIN_VERSION_REG, `$1${targets.packageVersion}`),
		readme: targets.readmeContent.replace(README_VERSION_REG, `$1${targets.packageVersion}$3`)
	};
}

/** 发布前版本一致性校验（供 workflow 与 release 流程复用） */
export function verifyVersions(): boolean {
	const targets = loadTargets();
	assertReplaceable(targets);

	const pluginVersion = targets.pluginContent.match(PLUGIN_VERSION_REG)?.[2];
	const readmeVersion = targets.readmeContent.match(README_VERSION_REG)?.[2];
	const { packageVersion } = targets;

	if (pluginVersion === packageVersion && readmeVersion === packageVersion) {
		console.log(`✅：版本一致 ${packageVersion}`);
		return true;
	}

	console.error(
		`🔴：版本不一致 package=${packageVersion} plugin=${pluginVersion ?? "-"} readme=${readmeVersion ?? "-"}`
	);
	return false;
}

const isVerifyOnly = process.argv.includes("--verify-only");

if (isVerifyOnly) {
	if (!verifyVersions()) {
		process.exit(1);
	}
} else {
	(function init() {
		const targets = loadTargets();
		const replaced = applyVersions(targets);
		writeFile(resolve(rootPath, "src/Plugin.php"), "src/Plugin.php", replaced.plugin);
		writeFile(resolve(rootPath, "README.md"), "README.md", replaced.readme);
		if (!verifyVersions()) {
			process.exit(1);
		}
		console.log(`✅：版本同步完成，新版本为 ${targets.packageVersion}`);
	})();
}

/*
 * @Author: mulingyuer
 * @Date: 2023-09-03 20:19:43
 * @LastEditTime: 2026-12-05
 * @LastEditors: mulingyuer
 * @Description: 将插件打包成 zip 文件
 * @FilePath: /Typecho_Plugin_JJEditor/buildCommand/zip.ts
 */
import { readdirSync, statSync, createWriteStream, existsSync } from "node:fs";
import { ZipArchive } from "archiver";
import { resolve, join, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
/** 仓库根目录 */
const rootPath = resolve(__dirname, "../");
/** 插件目录名（压缩包根目录 / Typecho 安装目录同名） */
const PLUGIN_DIR = "Typecho_Plugin_JJEditor";
/** 包内路径分隔符（zip 规范固定为 /，避免 Windows 解压出嵌套目录） */
const ZIP_SEP = "/";

/** 根目录白名单文件：显式列出，避免带入 .git/.vscode/plans/tests 等仓库文件 */
const FILE_WHITELIST = ["Plugin.php", "README.md"];

/** 可选资源最小集合：仅保留按需加载路径会用到的文件 */
const KATEX_KEEP_EXT = [".css", ".js"];
const KATEX_FONT_EXT = [".woff", ".woff2"];

/** 逐个路径段拒绝 ..，避免目录穿越 */
function hasTraversal(parts: string[]): boolean {
	return parts.some((part) => part === "..");
}

/** 按两种分隔符切分路径（不依赖 replaceAll，兼容 ES2020 lib） */
function splitPath(value: string): string[] {
	return value.split(/[\\/]/).filter(Boolean);
}

interface PackItem {
	/** 包内路径，使用 / 分隔 */
	name: string;
	/** 磁盘绝对路径 */
	path: string;
}

/** 过滤压缩副本与未使用的 katex 附带文件 */
function keepFile(segments: string[]): boolean {
	const fileName = segments[segments.length - 1];
	const ext = fileName.substring(fileName.lastIndexOf("."));

	// gzip / brotli 副本由服务端按 Accept-Encoding 选用，不进浏览器直连回退
	if (ext === ".gz" || ext === ".br") return false;

	if (segments[0] === "katex") {
		if (segments[1] === "contrib") return false;
		if (segments[1] === "fonts") return KATEX_FONT_EXT.includes(ext);
		return KATEX_KEEP_EXT.includes(ext);
	}

	return true;
}

/** dist 相对路径：以 posix / 分隔的段数组；目录终止于 .../dist/<dir> */
function distRelative(dir: string): string[] {
	// relativeSegments(distRoot, ...) 返回 ["sub", "file"]，不含 dist 自身
	const base = dir.split(sep).join("/");
	const root = rootPath.split(sep).join("/") + "/dist";
	return base.slice(root.length + 1).split("/").filter(Boolean);
}

/** 收集需要打包的文件 */
function collectItems(): PackItem[] {
	const items: PackItem[] = [];

	for (const fileName of FILE_WHITELIST) {
		const full = join(rootPath, fileName);
		if (existsSync(full) && statSync(full).isFile()) {
			items.push({ name: `${PLUGIN_DIR}/${fileName}`, path: full });
		}
	}

	const distRoot = join(rootPath, "dist");
	if (!existsSync(distRoot)) {
		throw new Error("dist 不存在，请先执行 pnpm build");
	}

	const walk = (dir: string) => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			const full = join(dir, entry.name);
			if (entry.isDirectory()) {
				walk(full);
				continue;
			}
			if (!entry.isFile()) continue;

			const segments = distRelative(dir).concat(entry.name.split(/[\\/]/));
			if (segments.length === 0 || hasTraversal(segments)) continue;
			if (!keepFile(segments)) continue;

			// 安装结构：<plugin>/dist/<sub>/<file>；Plugin.php 用 pluginAssetUrl + '/dist' 定位
			items.push({ name: `${PLUGIN_DIR}/dist/` + segments.join(ZIP_SEP), path: full });
		}
	};
	walk(distRoot);

	return items;
}

(function init() {
	const items = collectItems();
	const seen = new Set(items.map((item) => item.name));
	if (seen.size !== items.length) {
		throw new Error("存在重复的包内路径，请检查 dist 结构");
	}

	const output = createWriteStream(join(rootPath, `${PLUGIN_DIR}.zip`));
	const archive = new ZipArchive({ zlib: { level: 9 } });

	output.on("close", () => {
		const size = Math.floor((archive.pointer() / (1024 * 1024)) * 100) / 100;
		console.log(`🔯：打包zip完成，文件数 ${items.length}，大小 ${size} MB`);
	});

	archive.pipe(output);

	for (const item of items) {
		archive.file(item.path, { name: splitPath(item.name).join(ZIP_SEP) });
	}

	archive.finalize();
})();

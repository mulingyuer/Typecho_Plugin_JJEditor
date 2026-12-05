/*
 * @Author: mulingyuer
 * @Date: 2023-09-03 20:19:43
 * @LastEditTime: 2026-12-05
 * @LastEditors: mulingyuer
 * @Description: 将插件打包成 zip 文件
 * @FilePath: /Typecho_Plugin_JJEditor/buildCommand/zip.ts
 */
import AdmZip from "adm-zip";
import { ZipArchive } from "archiver";
import { createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentFilename = fileURLToPath(import.meta.url);
const currentDirname = dirname(currentFilename);
/** 仓库根目录 */
const rootPath = resolve(currentDirname, "../");
/** 插件目录名（压缩包顶层目录 / Typecho 安装目录同名） */
const PLUGIN_DIR = "Typecho_Plugin_JJEditor";
/** 唯一发布包目录与文件，避免旧包残留被误当成新产物 */
const RELEASE_DIR = join(rootPath, "release");
const ZIP_PATH = join(RELEASE_DIR, `${PLUGIN_DIR}.zip`);
/** 包内路径分隔符（zip 规范固定为 /，避免 Windows 解压出嵌套目录） */
const ZIP_SEP = "/";

/** 根目录白名单文件：显式列出，绝不读取源码、node_modules、日志或版本控制目录 */
const FILE_WHITELIST = ["Plugin.php", "README.md"] as const;

/** dist 关键产物：主入口、主样式、初始化脚本、友链样式 */
const REQUIRED_DIST_FILES = [
	"style.css",
	"jj_editor.js",
	"js/init.js",
	"css/base.css",
	"css/juejin.css",
	"css/links.css"
] as const;

/** 可选功能基础资源：缺失即视为产物不完整，不允许静默漏打包 */
const REQUIRED_OPTIONAL_FILES = ["katex/katex.min.css", "katex/katex.min.js", "js/mermaid.min.js"] as const;

/** 进包的 katex 后缀：字体仅保留 woff/woff2；contrib（mhchem 等）与说明文档不进包 */
const KATEX_KEEP_EXT = [".css", ".js"];
const KATEX_FONT_EXT = [".woff", ".woff2"];

function fail(message: string, detail?: unknown): never {
	console.error(`🔴：${message}`, detail ?? "");
	process.exit(1);
}

/** 统一转成正斜杠并按段切分 */
function splitSegments(value: string): string[] {
	return value.split(/[\\/]/).filter(Boolean);
}

interface PackItem {
	/** 包内路径，使用 / 分隔 */
	name: string;
	/** 磁盘绝对路径 */
	path: string;
}

/** 校验 dist 存在且非空 */
function assertDist(): void {
	const distRoot = join(rootPath, "dist");
	let stat: ReturnType<typeof statSync>;
	try {
		stat = statSync(distRoot);
	} catch {
		fail("dist 不存在，请先运行 pnpm build");
	}
	if (!stat.isDirectory()) {
		fail("dist 不是一个目录");
	}

	let entries: string[];
	try {
		entries = readdirSync(distRoot);
	} catch (error) {
		fail("读取 dist 失败", error);
	}
	if (entries.length === 0) {
		fail("dist 目录为空，请先运行 pnpm build");
	}
}

/** 打包前全量存在性校验：过滤只决定包内是否保留，不影响能否打包 */
function validateRequiredFiles(): void {
	const missing = [...REQUIRED_DIST_FILES, ...REQUIRED_OPTIONAL_FILES].filter(
		(file) => !existsSync(join(rootPath, "dist", file))
	);
	if (missing.length > 0) {
		fail(`dist 缺少必需文件：${missing.join(", ")}`);
	}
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

/** 取相对 dist 的路径（正斜杠），并拒绝越出 dist 的结果 */
function distRelative(full: string): string[] {
	const distRoot = resolve(rootPath).replace(/\\/g, ZIP_SEP) + `${ZIP_SEP}dist${ZIP_SEP}`;
	const normalized = full.replace(/\\/g, ZIP_SEP);
	if (!normalized.startsWith(distRoot)) {
		fail(`文件不在 dist 目录下：${full}`);
	}
	return splitSegments(normalized.slice(distRoot.length));
}

/** 收集需要打包的文件 */
function collectItems(): PackItem[] {
	assertDist();
	validateRequiredFiles();

	const items: PackItem[] = [];

	for (const fileName of FILE_WHITELIST) {
		const full = join(rootPath, fileName);
		if (!existsSync(full) || !statSync(full).isFile()) {
			fail(`缺少根目录白名单文件：${fileName}`);
		}
		items.push({ name: `${PLUGIN_DIR}/${fileName}`, path: full });
	}

	const distRoot = join(rootPath, "dist");

	const walk = (dir: string) => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			const full = join(dir, entry.name);
			if (entry.isDirectory()) {
				walk(full);
				continue;
			}
			if (!entry.isFile()) continue;

			const segments = distRelative(full);
			if (segments.length === 0 || segments.some((part) => part === "..")) continue;
			if (!keepFile(segments)) continue;

			// 安装结构：<plugin>/dist/<sub>/<file>；Plugin.php 用 pluginAssetUrl + '/dist' 定位
			items.push({ name: `${PLUGIN_DIR}/dist/${segments.join(ZIP_SEP)}`, path: full });
		}
	};
	walk(distRoot);

	const seen = new Set(items.map((item) => item.name));
	if (seen.size !== items.length) {
		fail("存在重复的包内路径，请检查 dist 结构");
	}

	return items;
}

/** 从 zip central directory 回读条目名（不依赖系统解压工具） */
function readZipEntries(file: string): string[] {
	let data: Buffer;
	try {
		data = readFileSync(file);
	} catch (error) {
		fail("读取生成的 zip 失败", error);
	}
	// EOCD 位于文件尾部，最多允许 65535 字节注释
	const MAX_COMMENT = 65_535;
	const minEOCD = Math.max(0, data.length - 22 - MAX_COMMENT);
	let eocd = -1;
	for (let i = data.length - 22; i >= minEOCD; i--) {
		if (data.readUInt32LE(i) === 0x06054b50) {
			eocd = i;
			break;
		}
	}
	if (eocd < 0) {
		fail("zip 中央目录缺失，压缩包可能损坏");
	}

	const count = data.readUInt16LE(eocd + 10);
	let offset = data.readUInt32LE(eocd + 16);
	const names: string[] = [];
	for (let i = 0; i < count && offset + 46 <= data.length; i++) {
		if (data.readUInt32LE(offset) !== 0x02014b50) break;
		const nameLen = data.readUInt16LE(offset + 28);
		const extraLen = data.readUInt16LE(offset + 30);
		const commentLen = data.readUInt16LE(offset + 32);
		names.push(data.toString("utf8", offset + 46, offset + 46 + nameLen));
		offset += 46 + nameLen + extraLen + commentLen;
	}
	return names;
}

/** 流关闭后校验最终产物：顶层目录唯一、必需文件齐全、条目数与打包输入一致 */
function verifyZip(expectedCount: number): void {
	if (!existsSync(ZIP_PATH)) {
		fail("打包完成后未找到 zip 文件");
	}

	let adm: AdmZip;
	try {
		adm = new AdmZip(ZIP_PATH);
		adm.getEntries();
	} catch (error) {
		fail("zip 结构损坏或写入未完成", error);
	}

	const names = readZipEntries(ZIP_PATH);
	if (names.length === 0) {
		fail("zip 中未解析到任何条目");
	}

	const fileNames = names.filter((name) => !name.endsWith("/"));
	const topDirs = new Set(fileNames.map((name) => name.split("/")[0]));
	if (topDirs.size !== 1 || [...topDirs][0] !== PLUGIN_DIR) {
		fail(`zip 顶层目录必须唯一且为 ${PLUGIN_DIR}/，实际为：${[...topDirs].join(", ")}`);
	}

	for (const fileName of FILE_WHITELIST) {
		if (!fileNames.includes(`${PLUGIN_DIR}/${fileName}`)) {
			fail(`zip 内缺少根文件：${PLUGIN_DIR}/${fileName}`);
		}
	}
	for (const file of REQUIRED_DIST_FILES) {
		if (!fileNames.includes(`${PLUGIN_DIR}/dist/${file}`)) {
			fail(`zip 内缺少关键产物：${PLUGIN_DIR}/dist/${file}`);
		}
	}

	if (fileNames.length !== expectedCount) {
		fail(`zip 内文件数（${fileNames.length}）与实际打包文件数（${expectedCount}）不一致`);
	}

	const sizeMB = Math.floor((statSync(ZIP_PATH).size / (1024 * 1024)) * 100) / 100;
	console.log(`✅：zip 校验通过，顶层目录 ${PLUGIN_DIR}/，文件数 ${fileNames.length}，大小 ${sizeMB} MB`);
}

(function init() {
	const items = collectItems();

	// 旧包先删再打：写入失败时不会把旧包误当成新产物
	rmSync(RELEASE_DIR, { recursive: true, force: true });
	mkdirSync(RELEASE_DIR, { recursive: true });

	const output = createWriteStream(ZIP_PATH);
	const archive = new ZipArchive({ zlib: { level: 9 } });

	let done = false;
	const streamFail = (message: string, detail?: unknown): void => {
		if (done) return;
		done = true;
		fail(message, detail);
	};

	archive.on("error", (error) => streamFail("归档过程出错：", error));
	output.on("error", (error) => streamFail("写入 zip 文件出错：", error));
	archive.on("warning", (error) => streamFail("归档出现警告：", error));

	// close 才代表压缩流完整关闭，此时回读 zip 做结构与数量校验
	output.on("close", () => {
		if (done) return;
		done = true;
		try {
			verifyZip(items.length);
		} catch (error) {
			fail("zip 结构校验失败：", error);
		}
	});

	archive.pipe(output);
	for (const item of items) {
		archive.file(item.path, { name: item.name });
	}
	void archive.finalize();

	console.log(`🍀：开始打包，文件数 ${items.length}`);
})();

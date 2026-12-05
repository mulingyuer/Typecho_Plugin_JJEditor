/*
 * @Author: mulingyuer
 * @Date: 2026-12-05
 * @LastEditTime: 2026-12-05
 * @LastEditors: mulingyuer
 * @Description: 构建后把插件入口与说明复制到 dist，使 dist 成为可直接安装的插件目录
 * @FilePath: /Typecho_Plugin_JJEditor/buildCommand/copy.ts
 * 怎么可能会有bug！！！
 */
import type { PluginOption } from "vite";
import { readFileSync, writeFileSync, statSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";

interface CopyOptions {
	/** 构建产物目录 */
	outDir: string;
}

interface StaticFile {
	/** 仓库根目录相对路径 */
	source: string;
	/** dist 内文件名 */
	target: string;
}

/** 必须随 dist 一起交付、保证插件可安装的最小静态文件 */
const STATIC_FILES: StaticFile[] = [
	{ source: "src/Plugin.php", target: "Plugin.php" },
	{ source: "README.md", target: "README.md" }
];

/** 仓库根目录。outDir 恒为 <根>/dist，因此取产物目录上级即为仓库根 */
function sourcePath(rootDir: string, relative: string): string {
	return resolve(rootDir, "..", relative);
}

function fail(message: string, detail?: unknown): never {
	console.error(`🔴：${message}`, detail ?? "");
	process.exit(1);
}

/** 构建后复制插件根文件：Typecho 要求入口 PHP 位于插件目录 */
export function copyPluginPluginFiles({ outDir }: CopyOptions): PluginOption {
	/** 解析后的绝对产物目录 */
	let resolvedOutDir = "";
	return {
		name: "jj-copy-plugin-files",
		apply: "build",
		enforce: "post",
		configResolved(config) {
			resolvedOutDir = isAbsolute(outDir) ? outDir : resolve(config.root, outDir);
		},
		closeBundle() {
			for (const file of STATIC_FILES) {
				const source = sourcePath(resolvedOutDir, file.source);
				let content: Buffer;
				try {
					if (!statSync(source).isFile()) {
						fail(`不是文件：${source}`);
					}
					content = readFileSync(source);
				} catch (error) {
					fail(`读取 ${file.source} 失败`, error);
				}
				try {
					writeFileSync(resolve(resolvedOutDir, file.target), content);
				} catch (error) {
					fail(`写入 dist/${file.target} 失败`, error);
				}
			}
		}
	};
}

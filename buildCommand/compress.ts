/*
 * @Author: mulingyuer
 * @Date: 2026-12-05
 * @LastEditTime: 2026-12-05
 * @LastEditors: mulingyuer
 * @Description: 生产构建压缩插件（gzip + brotli）
 * @FilePath: /Typecho_Plugin_JJEditor/buildCommand/compress.ts
 * 怎么可能会有bug！！！
 */
import type { PluginOption } from "vite";
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join, basename, isAbsolute, resolve } from "node:path";
import { promisify } from "node:util";
import { gzip, brotliCompress, constants } from "node:zlib";

const gzipAsync = promisify(gzip);
const brotliAsync = promisify(brotliCompress);

/** 参与压缩的后缀（与 vite-plugin-compression 默认过滤器一致） */
const COMPRESS_RE = /\.(js|mjs|json|css|html)$/i;
/** 单文件压缩阈值（字节），与 vite-plugin-compression 默认值一致 */
const THRESHOLD = 1025;

interface CompressOptions {
	/** 构建产物目录 */
	outDir: string;
	/** 是否输出日志 */
	verbose?: boolean;
}

/** 递归收集文件 */
function collectFiles(root: string): string[] {
	const result: string[] = [];
	const walk = (dir: string) => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			const full = join(dir, entry.name);
			if (entry.isDirectory()) {
				walk(full);
			} else if (entry.isFile()) {
				result.push(full);
			}
		}
	};
	walk(root);
	return result;
}

/** 生产压缩插件：单次构建内串行产出 gzip 与 brotli。
 * vite-plugin-compression 的 mtimeCache 为模块级共享，同进程注册多个实例时
 * 后一个会命中缓存整体跳过；这里自行实现，保证两种算法都完整产出。 */
export function compressPlugin({ outDir, verbose = true }: CompressOptions): PluginOption {
	/** 解析后的绝对产物目录 */
	let resolvedOutDir = "";
	return {
		name: "jj-local-compression",
		apply: "build",
		enforce: "post",
		configResolved(config) {
			resolvedOutDir = isAbsolute(outDir) ? outDir : resolve(config.root, outDir);
		},
		async closeBundle() {
			const outDir = resolvedOutDir;
			const files = collectFiles(outDir).filter((file) => COMPRESS_RE.test(file));
			const logger = this.environment.config.logger;
			const records: Array<{ name: string; oldSize: number; gzipSize: number; brotliSize: number }> = [];
			for (const file of files) {
				const { size } = statSync(file);
				if (size < THRESHOLD) continue;
				const content = readFileSync(file);
				const relative = file.slice(outDir.length).replace(/^[\\/]/, "");
				const targets: Array<{ ext: string; data: Buffer }> = [];
				try {
					targets.push({ ext: ".gz", data: await gzipAsync(content) });
					targets.push({
						ext: ".br",
						data: await brotliAsync(content, {
							params: {
								[constants.BROTLI_PARAM_QUALITY]: 11,
								[constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT
							}
						})
					});
				} catch (error) {
					logger.error(`[jj-local-compression] compress failed: ${relative}`);
					continue;
				}
				for (const target of targets) {
					writeFileSync(`${file}${target.ext}`, target.data);
				}
				records.push({
					name: relative,
					oldSize: size,
					gzipSize: targets[0].data.byteLength,
					brotliSize: targets[1].data.byteLength
				});
			}
			if (verbose && records.length > 0) {
				logger.info(`\n✨ [jj-local-compression]: ${basename(outDir)}/ compressed successfully:`);
				for (const record of records) {
					const sizeText = `${(record.oldSize / 1024).toFixed(2)}kb / gzip: ${(record.gzipSize / 1024).toFixed(2)}kb / brotli: ${(record.brotliSize / 1024).toFixed(2)}kb`;
					logger.info(`  ${record.name.padEnd(56)} ${sizeText}`);
				}
				logger.info("");
			}
		}
	};
}

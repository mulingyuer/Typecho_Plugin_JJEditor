/*
 * @Author: mulingyuer
 * @Date: 2023-08-26 23:50:22
 * @LastEditTime: 2023-09-05 00:37:56
 * @LastEditors: mulingyuer
 * @Description: vite配置文件
 * @FilePath: /Typecho_Plugin_JJEditor/vite.config.ts
 * 怎么可能会有bug！！！
 */
import { defineConfig } from "vite";
import type { PluginOption } from "vite";
import { compressPlugin } from "./buildCommand/compress.js";
import { copyPluginPluginFiles } from "./buildCommand/copy.js";

export default defineConfig(() => {
	/** 插件 */
	const plugins: PluginOption[] = [];
	if (process.env.mode === "production") {
		//压缩处理：gzip + brotli，替代 vite-plugin-compression
		plugins.push(
			compressPlugin({
				outDir: "dist",
				verbose: true
			})
		);
	}

	// 插件入口与说明属于静态文件，复制到 dist 后可整目录作为 Typecho 插件目录安装
	plugins.push(
		copyPluginPluginFiles({
			outDir: "dist"
		})
	);

	return {
		build: {
			outDir: "dist",
			// dist 是唯一构建产物目录：每次构建清空重建，避免旧 chunk/静态副本残留进发布包
			emptyOutDir: true,
			lib: {
				entry: "src/main.ts",
				// 主产物为 ESM：Shiki 语言/主题必须按需动态 import，
				// 单入口 iife 会强制内联动态导入，导致 360 门语言无法按需加载。
				formats: ["es"]
			},
			rollupOptions: {
				// 确保外部化处理那些你不想打包进库的依赖（mermaid/katex 由 Plugin.php 单独注入）
				external: ["mermaid", "katex"],
				output: {
					// 固定 CSS 产物名，保持 Plugin.php 中的资源路径不变；其余资源沿用默认命名
					assetFileNames: (asset) => (asset.name?.endsWith(".css") ? "style.[ext]" : "[name]-[hash].[ext]"),
					entryFileNames: "jj_editor.js",
					chunkFileNames: "chunks/[name]-[hash].js"
				}
			},
			sourcemap: false
		},
		define: {
			// 仅替换依赖内部使用的 NODE_ENV；源码未使用 process.env，
			// 避免注入整个环境对象或残留 process 引用导致浏览器报错。
			"process.env.NODE_ENV": JSON.stringify(process.env.mode === "production" ? "production" : "development")
		},
		plugins
	};
});

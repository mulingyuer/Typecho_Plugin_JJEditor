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

	return {
		build: {
			outDir: "dist",
			lib: {
				entry: "src/main.ts",
				name: "JJEditor",
				fileName: "jj_editor",
				formats: ["iife"]
			},
			rollupOptions: {
				// 确保外部化处理那些你不想打包进库的依赖
				external: ["highlight.js", "mermaid", "katex"],
				output: {
					// 固定 CSS 产物名，保持 Plugin.php 中的资源路径不变；其余资源沿用默认命名
					assetFileNames: (asset) => (asset.name?.endsWith(".css") ? "style.[ext]" : "[name]-[hash].[ext]")
				}
			},
			sourcemap: true
		},
		define: {
			// 仅替换依赖内部使用的 NODE_ENV；源码未使用 process.env，
			// 避免注入整个环境对象或残留 process 引用导致浏览器报错。
			"process.env.NODE_ENV": JSON.stringify(process.env.mode === "production" ? "production" : "development")
		},
		plugins
	};
});

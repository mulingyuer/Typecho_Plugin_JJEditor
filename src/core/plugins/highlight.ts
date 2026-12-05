/*
 * @Author: mulingyuer
 * @Date: 2023-08-27 14:43:07
 * @LastEditTime: 2023-08-27 14:46:19
 * @LastEditors: mulingyuer
 * @Description: 代码高亮插件
 * @FilePath: /Typecho_Plugin_JJEditor/src/core/plugins/highlight.ts
 * 怎么可能会有bug！！！
 */
import type { BytemdPlugin, BytemdEditorContext } from "bytemd";

/** highlight.js 实例（可能来自全局变量或动态导入） */
type Hljs = {
	highlightElement(element: HTMLElement): void;
};

export interface HighlightPluginOptions {
	/** 首次加载完成后的回调 */
	init?: (hljs: Hljs) => void | Promise<void>;
}

/** 读取 window 上的依赖全局变量（避免与依赖包自身的 UMD 类型声明冲突） */
function readGlobal<K extends string, T>(key: K): T | undefined {
	return (window as unknown as Record<string, unknown>)[key] as T | undefined;
}

/** 代码高亮插件：对预览区 pre > code 调用 highlight.js */
export default function highlight(options: HighlightPluginOptions = {}): BytemdPlugin {
	const { init } = options;
	let hljs = readGlobal<"hljs", Hljs>("hljs");
	let pending: Promise<Hljs> | null = null;

	const load = async (): Promise<Hljs | undefined> => {
		if (hljs) return hljs;
		if (!pending) {
			pending = import("highlight.js")
				.then((m) => {
					const instance = m.default as unknown as Hljs;
					hljs = instance;
					return instance;
				})
				.finally(() => {
					pending = null;
				});
		}
		return pending;
	};

	return {
		viewerEffect({ markdownBody }: { markdownBody: HTMLElement }) {
			(async () => {
				const els = markdownBody.querySelectorAll("pre>code");
				if (els.length === 0) return;
				const instance = await load();
				if (!instance) return;
				if (init) await init(instance);
				els.forEach((el) => {
					instance.highlightElement(el as HTMLElement);
				});
			})();
		}
	};
}

export type { BytemdEditorContext };

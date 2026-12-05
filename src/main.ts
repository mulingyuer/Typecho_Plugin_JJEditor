import "./styles/reset.scss";
import "./styles/editor.scss";
import { JJEditor } from "./core/index";

/** 当前实例，重复构造时先销毁旧实例，避免同一容器挂载多个编辑器 */
let current: JJEditor | null = null;

const start = (): void => {
	try {
		current?.dispose();
		current = new JJEditor();
	} catch (error) {
		// 初始化失败时保留原始 textarea，不影响 Typecho 原生编辑与保存
		console.error("[Typecho_Plugin_JJEditor] 初始化失败：", error);
	}
};

if (document.readyState === "loading") {
	document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
	start();
}

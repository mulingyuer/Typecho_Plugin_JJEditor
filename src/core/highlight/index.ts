import type { BytemdPlugin, BytemdViewerContext } from "bytemd";
import { readRawLanguage, resolveLanguageId, resolveLanguageLabel } from "./lang-map";
import { HIGHLIGHT_THEME_MAP, FALLBACK_HIGHLIGHT_THEME } from "../constant/markdown";
import { HIGHLIGHT_THEME_CHANGE_EVENT } from "./theme-event";

/** 行 span 类名 */
const LINE_CLASS = "line";
/** 行号开关类名，加在 code 上 */
const SHOW_NUMBER_CLASS = "has-line-number";
/** 已高亮标记，避免重复处理 */
const HIGHLIGHTED_ATTR = "data-code-highlighted";
/** 稳定类名，供文章主题端样式覆盖预览中的 pre > code 背景/前景规则 */
const CODE_BLOCK_CLASS = "code-block";
/** 本次渲染使用的 Shiki 主题 id，切换主题时据此判断是否需要重渲 */
const APPLIED_THEME_ATTR = "data-code-theme-applied";
/** 存储主题 key，便于诊断 */
const THEME_ATTR = "data-code-theme";
/** 高亮器初始化状态：异步初始化只等待一次，避免并发重复建实例 */

export interface HighlightPreviewPluginOptions {
	/** 当前代码高亮主题 key（后台字段值，空串表示由文章主题映射） */
	theme?: () => string;
	/** 异步任务取消标记；返回 true 时中止渲染 */
	isCancelled?: () => boolean;
	/** 预览根节点；缺省时回退到 document.body */
	scope?: () => ParentNode;
}

/** fontStyle 是 TextMate FontStyle 位掩码：1 italic / 2 bold / 4 underline / 8 strikethrough */
function buildTokenStyle(styles: Record<string, unknown>): string {
	const parts: string[] = [];
	if (typeof styles.color === "string") parts.push(`color:${styles.color}`);
	if (typeof styles.bgColor === "string") parts.push(`background-color:${styles.bgColor}`);
	const fontStyle = Number(styles.fontStyle ?? 0);
	if (fontStyle & 1) parts.push("font-style:italic");
	if (fontStyle & 2) parts.push("font-weight:bold");
	if (fontStyle & 4) parts.push("text-decoration:underline");
	if (fontStyle & 8) parts.push("text-decoration:line-through");
	return parts.join(";");
}

/** 主题 key → Shiki 主题 id */
export function resolveThemeId(key: string): string {
	const trimmed = (key ?? "").trim();
	if (!trimmed) return FALLBACK_HIGHLIGHT_THEME;
	return HIGHLIGHT_THEME_MAP[trimmed] ?? FALLBACK_HIGHLIGHT_THEME;
}

/** 把 Shiki tokens 转为行内 span 片段；行间插入显式换行文本节点，保证复制不丢换行 */
function buildTokensFragment(lines: import("shiki/core").ThemedToken[][]): DocumentFragment {
	const fragment = document.createDocumentFragment();
	lines.forEach((tokens, index) => {
		const line = document.createElement("span");
		line.className = LINE_CLASS;
		line.dataset.lineNum = String(index + 1);
		for (const token of tokens) {
			const span = document.createElement("span");
			span.textContent = token.content;
			const style = buildTokenStyle({
				color: token.color,
				bgColor: token.bgColor,
				fontStyle: token.fontStyle
			});
			if (style) span.setAttribute("style", style);
			line.appendChild(span);
		}
		fragment.appendChild(line);
		if (index < lines.length - 1) fragment.appendChild(document.createTextNode("\n"));
	});
	return fragment;
}

/** 高亮失败 / 纯文本降级：保持行号结构，代码文本不丢失 */
function renderPlainText(codeEl: HTMLElement, text: string): void {
	const fragment = document.createDocumentFragment();
	const lines = text.split("\n");
	lines.forEach((content, index) => {
		const line = document.createElement("span");
		line.className = LINE_CLASS;
		line.dataset.lineNum = String(index + 1);
		line.textContent = content;
		fragment.appendChild(line);
		if (index < lines.length - 1) fragment.appendChild(document.createTextNode("\n"));
	});
	codeEl.replaceChildren(fragment);
}

/**
 * 代码高亮预览插件。
 *
 * 与 JJ主题前台方案一致：Shiki `codeToTokens` 把 token 样式内联为
 * `code > span.line`，主题底色写入 `pre` 的 CSS 变量，不再依赖 highlight.js
 * 或任何 highlight CSS，因此不会与前台 Shiki 冲突。
 *
 * 除 viewerEffect（预览更新时触发）外，还监听主题切换事件：
 * 主题字段变化不改 Markdown 内容，bytemd 不会重跑 viewerEffect。
 */
export default function highlight(options: HighlightPreviewPluginOptions = {}): BytemdPlugin {
	const { theme, isCancelled, scope } = options;

	/** 同步主题快照；字段缺失时回退默认主题 */
	const currentThemeKey = (): string => (theme?.() ?? "").trim() || FALLBACK_HIGHLIGHT_THEME;

	/**
	 * 等待 Shiki 运行时就绪。
	 *
	 * 每个插件实例只预热一次，避免并发建多个高亮器；
	 * 失败时回退纯文本，不阻断预览与其它代码块。
	 */
	let highlightInitPromise: Promise<void> | null = null;
	const ensureReady = async (): Promise<boolean> => {
		if (!highlightInitPromise) {
			highlightInitPromise = (async () => {
				const { preloadWasm } = await import("./highlighter");
				preloadWasm();
			})();
		}
		try {
			await highlightInitPromise;
			return true;
		} catch (error) {
			console.warn("[Typecho_Plugin_JJEditor] 代码高亮初始化失败：", error);
			return false;
		}
	};

	/** 在指定根节点内按当前主题渲染全部待处理代码块 */
	const renderAll = async (root: ParentNode): Promise<void> => {
		if (isCancelled?.()) return;
		const codeEls = Array.from(root.querySelectorAll<HTMLElement>("pre > code"));
		if (codeEls.length === 0) return;
		if (!(await ensureReady())) return;

		const themeKey = currentThemeKey();
		const themeId = resolveThemeId(themeKey);

		// 只选真正需要处理的节点：同主题且已成功高亮的跳过，失败块始终重试，避免残留旧样式或无法恢复
		const pending = codeEls.filter((el) => {
			const applied = el.getAttribute(APPLIED_THEME_ATTR);
			if (applied !== themeId) return true;
			return el.getAttribute(HIGHLIGHTED_ATTR) !== "done";
		});
		if (pending.length === 0) return;

		let highlightCode: typeof import("./highlighter").highlightCode;
		try {
			({ highlightCode } = await import("./highlighter"));
		} catch (error) {
			console.warn("[Typecho_Plugin_JJEditor] 高亮器加载失败，已保留纯文本：", error);
			pending.forEach((el) => renderPlainText(el, el.textContent ?? ""));
			return;
		}

		for (const codeEl of pending) {
			if (isCancelled?.()) return;
			const themeKeyForEl = themeKey || FALLBACK_HIGHLIGHT_THEME;
			codeEl.classList.add(SHOW_NUMBER_CLASS, CODE_BLOCK_CLASS);
			codeEl.setAttribute(THEME_ATTR, themeKeyForEl);

			const rawText = (codeEl.textContent ?? "").replace(/\n$/, "");
			const raw = readRawLanguage(codeEl.classList);
			const langId = resolveLanguageId(raw) || "text";

			try {
				const result = await highlightCode(rawText, langId, themeId);
				// 重渲前清掉上一轮主题标记，避免旧主题残留导致后续判定误判
				codeEl.removeAttribute(HIGHLIGHTED_ATTR);
				codeEl.removeAttribute(APPLIED_THEME_ATTR);
				codeEl.replaceChildren(buildTokensFragment(result.lines));

				const pre = codeEl.closest("pre");
				if (pre instanceof HTMLElement) {
					pre.style.setProperty("--code-block-bg", result.bg);
					pre.style.setProperty("--code-block-fg", result.fg);
				}
				if (raw) codeEl.setAttribute("lang", resolveLanguageLabel(langId, raw));
				codeEl.setAttribute(HIGHLIGHTED_ATTR, "done");
			} catch (error) {
				// 高亮失败保留纯文本与基础样式，不影响阅读与其它代码块
				console.warn("[Typecho_Plugin_JJEditor] 代码高亮失败，已保留纯文本：", error);
				renderPlainText(codeEl, rawText);
				const pre = codeEl.closest("pre");
				if (pre instanceof HTMLElement) {
					pre.style.setProperty("--code-block-bg", "transparent");
					pre.style.setProperty("--code-block-fg", "inherit");
				}
				codeEl.setAttribute(HIGHLIGHTED_ATTR, "fallback");
			}
			// 成功与降级都标记为已应用，下一轮同主题不再重复处理
			codeEl.setAttribute(APPLIED_THEME_ATTR, themeId);
		}
	};

	return {
		viewerEffect({ markdownBody }: BytemdViewerContext) {
			void renderAll(markdownBody).catch((error) => {
				console.warn("[Typecho_Plugin_JJEditor] 代码高亮初始化失败：", error);
			});

			// 主题切换：内容不变，bytemd 不会重跑 viewerEffect，这里主动重渲
			const root = scope?.() ?? document;
			const onThemeChange = (): void => {
				if (isCancelled?.()) return;
				void renderAll(root).catch((error) => {
					console.warn("[Typecho_Plugin_JJEditor] 代码高亮重渲失败：", error);
				});
			};
			root.addEventListener(HIGHLIGHT_THEME_CHANGE_EVENT, onThemeChange as EventListener);

			return () => {
				root.removeEventListener(HIGHLIGHT_THEME_CHANGE_EVENT, onThemeChange as EventListener);
			};
		}
	};
}

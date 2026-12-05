import { createBundledHighlighter } from "shiki/core";
import type { HighlighterGeneric, LanguageInput } from "shiki/core";
import { createOnigurumaEngine } from "shiki/engine/oniguruma";
import { bundledThemeTable } from "./themes";
import { buildLanguageRegistry, type LanguageLoader } from "./languages";

/** shiki 只关心语言/主题 id 字符串，用 any 占位避免与注册表泛型互相牵制 */
type AnyHighlighter = HighlighterGeneric<any, any>;

/** highlighter 实例缓存，语言与主题全部按需加载 */
let highlighterPromise: Promise<AnyHighlighter> | undefined;

const languageRegistry: Record<string, LanguageInput> = buildLanguageRegistry() as unknown as Record<
	string,
	LanguageInput
>;
void (null as unknown as LanguageLoader | undefined);

/**
 * 获取全局唯一的高亮器实例。
 * `langs` / `themes` 只登记不预加载，运行时按需 `loadLanguage` / `loadTheme`（两者幂等）。
 */
function getHighlighter(): Promise<AnyHighlighter> {
	return (highlighterPromise ??= createBundledHighlighter({
		langs: languageRegistry,
		themes: bundledThemeTable,
		engine: () => createOnigurumaEngine(import("shiki/wasm"))
	})({ langs: [], themes: [] }));
}

/**
 * 唤醒 Oniguruma WASM 载荷下载（首个代码块真正需要时才下载）。
 * 失败静默忽略，正常触发流程不受影响。
 */
export function preloadWasm(): void {
	const run = () => {
		import("shiki/wasm").catch((error) => console.warn("[Typecho_Plugin_JJEditor] WASM 预热失败：", error));
	};
	if (typeof requestIdleCallback === "function") {
		requestIdleCallback(run);
	} else {
		window.setTimeout(run, 2000);
	}
}

/**
 * 高亮单块代码，返回按行拆分的 tokens 与主题前景色、背景色。
 * @param code 纯代码文本（不含行号）
 * @param langId 语言 id（已归位为主 id），未知传 "text"
 * @param themeId Shiki 主题 id
 */
export async function highlightCode(
	code: string,
	langId: string,
	themeId: string
): Promise<{ lines: import("shiki/core").ThemedToken[][]; fg: string; bg: string }> {
	const highlighter = await getHighlighter();
	await Promise.all([highlighter.loadTheme(themeId), highlighter.loadLanguage(langId)]);
	const result = highlighter.codeToTokens(code, { lang: langId, theme: themeId });
	const fg = result.fg ?? "#000";
	const bg = result.bg ?? "transparent";
	return { lines: result.tokens, fg, bg };
}

import { LANGUAGE_ALIASES, LANGUAGE_LABELS, SUPPORTED_LANGUAGE_IDS } from "./languages";

/** 支持语言集合 */
const SUPPORTED = new Set<string>(SUPPORTED_LANGUAGE_IDS);
/**
 * 短写别名：Shiki 多数语言的主 id 即短写（如 `js` 别名指向 `javascript`），
 * 未在清单内命中时按别名归位到主 id。
 */
const SHORT_ALIASES: Record<string, string> = {
	js: "javascript",
	ts: "typescript",
	cjs: "javascript",
	mjs: "javascript",
	cts: "typescript",
	mts: "typescript",
	py: "python",
	rb: "ruby",
	rs: "rust",
	kt: "kotlin",
	yml: "yaml",
	md: "markdown",
	cs: "csharp",
	objc: "objective-c",
	ps1: "powershell",
	pwsh: "powershell",
	// Shiki 中 bash/zsh/ksh 是 shellscript 的别名，但 shorthand 不会自动归位，需显式映射；
	// LANGUAGE_ALIASES 先展开，否则其中的 sh/zsh/ksh/console → bash 会覆盖这里的正确目标。
	...LANGUAGE_ALIASES,
	sh: "shellscript",
	zsh: "shellscript",
	ksh: "shellscript",
	console: "shellscript"
};

/**
 * 判断语言 id 是否可由本插件的按需注册表加载。
 * `text` 为 Shiki 特殊纯文本 id，始终可用。
 */
export function hasLanguage(id: string): boolean {
	if (!id) return false;
	if (id === "text") return true;
	return SUPPORTED.has(id);
}

/** 从 code 的 classList 读取第一个 language-/lang- 标记的原始语言名并小写化 */
export function readRawLanguage(classList: DOMTokenList): string {
	for (const value of classList) {
		for (const prefix of ["language-", "lang-"]) {
			if (!value.startsWith(prefix)) continue;
			return value.slice(prefix.length).trim().toLowerCase();
		}
	}
	return "";
}

/** 把原始语言名解析为可加载的 Shiki 主 id；未识别返回空串 */
export function resolveLanguageId(raw: string): string {
	if (!raw) return "";
	if (raw === "text") return "text";
	const alias = SHORT_ALIASES[raw] ?? raw;
	return SUPPORTED.has(alias) ? alias : "";
}

/** 取语言标签的友好显示名，取不到时回退为原始小写名 */
export function resolveLanguageLabel(id: string, raw: string): string {
	return LANGUAGE_LABELS[id] ?? raw;
}

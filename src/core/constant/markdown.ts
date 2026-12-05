/*
 * @Author: mulingyuer
 * @Date: 2023-12-23 00:03:29
 * @LastEditTime: 2023-12-23 00:03:32
 * @LastEditors: mulingyuer
 * @Description: 文章相关常量
 * @FilePath: /Typecho_Plugin_JJEditor/src/core/constant/markdown.ts
 * 怎么可能会有bug！！！
 */

/**
 * 文章主题 → 默认代码高亮主题 key。
 * 与主题端 `defaultMarkdownThemeHighlightMap` 保持一致。
 */
export const MARKDOWN_HIGHLIGHT_MAP: Record<string, string> = {
	juejin: "juejin",
	github: "github",
	smartblue: "juejin",
	cyanosis: "atom-one-dark",
	"channing-cyan": "juejin",
	fancy: "juejin",
	hydrogen: "juejin",
	"v-green": "juejin",
	"vue-pro": "monokai",
	"healer-readable": "srcery",
	"mk-cute": "juejin",
	"geek-black": "monokai",
	"qklhk-chocolate": "juejin",
	orange: "atom-one-light",
	"scrolls-light": "juejin",
	"simplicity-green": "juejin",
	arknights: "atom-one-light",
	// 旧 base16/tomorrow-night 在主题端已无产物，迁移后映射为 github-dark
	vuepress: "github-dark",
	nico: "atelier-sulphurpool-light",
	"devui-blue": "juejin",
	"serene-rose": "atom-one-dark",
	"z-blue": "androidstudio",
	minimalism: "atom-one-dark",
	yu: "atom-one-dark",
	keepnice: "github"
};

/**
 * 后台「文章代码块主题」key → Shiki 主题 id。
 * 与主题端 `theme-map.ts` 的 `THEME_ALIAS` 保持一致；未命中回落 `juejin`。
 */
export const HIGHLIGHT_THEME_MAP: Record<string, string> = {
	juejin: "juejin",
	github: "github-light",
	"github-gist": "github-light",
	"atom-one-dark": "one-dark-pro",
	"atom-one-light": "one-light",
	monokai: "monokai",
	"monokai-sublime": "monokai",
	srcery: "gruvbox-dark-hard",
	tomorrow: "github-light-default",
	"tomorrow-night-blue": "github-dark-default",
	"tomorrow-night-eighties": "github-dark-dimmed",
	"tomorrow-night": "github-light",
	smartblue: "github-light",
	"atelier-sulphurpool-light": "snazzy-light",
	androidstudio: "material-theme-darker",
	"a11y-dark": "github-dark-high-contrast",
	"a11y-light": "github-light-high-contrast",
	zenburn: "slack-dark",
	// 文章主题映射可能产出 github-dark（如 vuepress），需能解析为真实 Shiki 主题 id
	"github-dark": "github-dark",
	vuepress: "github-dark"
};

/** 默认回退高亮主题 key（与主题端一致） */
export const FALLBACK_HIGHLIGHT_THEME = "juejin";

/** 后台「无」选项的值：下拉框首项为空串，代表由文章主题映射 */
export const EMPTY_HIGHLIGHT_THEME = "";

/** 代码块主题 key 白名单：与主题端 `markdownHighlightMap` 选项一致 */
export const HIGHLIGHT_THEME_KEYS = [
	"juejin",
	"github",
	"github-gist",
	"atom-one-dark",
	"atom-one-light",
	"monokai",
	"monokai-sublime",
	"srcery",
	"tomorrow-night-blue",
	"tomorrow-night-eighties",
	"tomorrow-night",
	"tomorrow",
	"atelier-sulphurpool-light",
	"androidstudio",
	"a11y-dark",
	"a11y-light",
	"zenburn"
];

/** 代码块主题 key 是否为白名单内的合法值（空串表示“无”，按映射处理） */
export function isHighlightThemeKey(value: string): boolean {
	return value === EMPTY_HIGHLIGHT_THEME || HIGHLIGHT_THEME_KEYS.includes(value);
}

/**
 * 文章主题 → 默认代码高亮 key。
 * 与主题端 `defaultMarkdownThemeHighlightMap` 一致；未命中的文章主题回退掘金主题。
 */
export function resolveArticleHighlightKey(articleTheme: string): string {
	return MARKDOWN_HIGHLIGHT_MAP[articleTheme] ?? FALLBACK_HIGHLIGHT_THEME;
}

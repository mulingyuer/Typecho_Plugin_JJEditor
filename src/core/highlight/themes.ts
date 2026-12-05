import type { ThemeInput } from "shiki";
import { juejinTheme } from "./juejin";

/**
 * Shiki 主题登记表：键为 Shiki 主题 id，值按需 `import()` 加载。
 * 与主题端 `themes/index.ts` 的表一致，保证预览与前台使用同一套主题。
 */
export const bundledThemeTable: Record<string, ThemeInput> = {
	juejin: juejinTheme,
	"github-light": () => import("@shikijs/themes/github-light").then((m) => m.default),
	"github-light-default": () => import("@shikijs/themes/github-light-default").then((m) => m.default),
	"github-light-high-contrast": () => import("@shikijs/themes/github-light-high-contrast").then((m) => m.default),
	"github-dark": () => import("@shikijs/themes/github-dark").then((m) => m.default),
	"github-dark-default": () => import("@shikijs/themes/github-dark-default").then((m) => m.default),
	"github-dark-dimmed": () => import("@shikijs/themes/github-dark-dimmed").then((m) => m.default),
	"github-dark-high-contrast": () => import("@shikijs/themes/github-dark-high-contrast").then((m) => m.default),
	"one-dark-pro": () => import("@shikijs/themes/one-dark-pro").then((m) => m.default),
	"one-light": () => import("@shikijs/themes/one-light").then((m) => m.default),
	monokai: () => import("@shikijs/themes/monokai").then((m) => m.default),
	"gruvbox-dark-hard": () => import("@shikijs/themes/gruvbox-dark-hard").then((m) => m.default),
	"snazzy-light": () => import("@shikijs/themes/snazzy-light").then((m) => m.default),
	"material-theme-darker": () => import("@shikijs/themes/material-theme-darker").then((m) => m.default),
	"slack-dark": () => import("@shikijs/themes/slack-dark").then((m) => m.default)
};

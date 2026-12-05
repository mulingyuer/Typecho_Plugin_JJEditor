import type { ThemeRegistration } from "shiki";

/**
 * 与主题端 `themes/juejin.ts` 同源：由旧 hljs github/juejin CSS 转写为 Shiki 主题，
 * 保证编辑器预览与前台 `juejin` 高亮观感一致。
 */
export const juejinTheme: ThemeRegistration = {
	name: "juejin",
	type: "light",
	bg: "#f8f8f8",
	fg: "#333",
	settings: [
		{
			scope: ["comment", "punctuation.definition.comment", "string.comment"],
			settings: { foreground: "#998", fontStyle: "italic" }
		},
		{
			scope: ["keyword", "storage", "storage.type", "keyword.control", "keyword.operator.word"],
			settings: { foreground: "#333", fontStyle: "bold" }
		},
		{
			scope: [
				"constant",
				"constant.numeric",
				"constant.language",
				"variable.language",
				"variable.other",
				"tpl.template-variable",
				"markup.meta.diff.header"
			],
			settings: { foreground: "teal" }
		},
		{
			scope: ["string", "punctuation.definition.string", "string.doctag", "meta.diff"],
			settings: { foreground: "#d14" }
		},
		{
			scope: ["entity.name.section", "entity.name.tag", "entity.name.selector", "selector-id", "markup.heading"],
			settings: { foreground: "#900", fontStyle: "bold" }
		},
		{
			scope: [
				"entity.name.class",
				"entity.name.type",
				"entity.name.function",
				"entity.other.inherited-class",
				"support.type",
				"support.class"
			],
			settings: { foreground: "#458", fontStyle: "bold" }
		},
		{
			scope: ["meta.tag", "entity.other.attribute-name", "markup.tag", "attribute-name"],
			settings: { foreground: "navy", fontStyle: "" }
		},
		{ scope: ["string.regexp", "markup.underline.link", "link"], settings: { foreground: "#009926" } },
		{
			scope: ["constant.other.symbol", "punctuation.definition.list", "markup.bullet", "markup.symbol"],
			settings: { foreground: "#990073" }
		},
		{
			scope: ["support.function", "support.constant", "support.builtin", "builtin-name"],
			settings: { foreground: "#0086b3" }
		},
		{ scope: ["meta", "meta.object-literal.key"], settings: { foreground: "#999", fontStyle: "bold" } },
		{ scope: ["markup.deleted", "markup.diff.deleted"], settings: { background: "#fdd" } },
		{ scope: ["markup.inserted", "markup.diff.inserted"], settings: { background: "#dfd" } },
		{ scope: ["markup.bold", "markup.strong"], settings: { fontStyle: "bold" } },
		{ scope: ["markup.italic", "markup.emphasis"], settings: { fontStyle: "italic" } }
	]
};

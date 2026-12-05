import type { MaybeArray, MaybeModule, LanguageRegistration } from "shiki/core";

/**
 * 预览高亮支持的语言清单（按需加载，避免打包全量 360 门语言）。
 * 覆盖 Typecho/Markdown 常见语言；未命中的一律降级为纯文本，不影响阅读。
 * 键为 Shiki 语言 id（如 `typescript`），别名通过 → 映射到主 id。
 */
export const SUPPORTED_LANGUAGE_IDS = [
	"javascript",
	"typescript",
	"jsx",
	"tsx",
	"json",
	"json5",
	"jsonc",
	"html",
	"xml",
	"css",
	"scss",
	"less",
	"vue",
	"svelte",
	"markdown",
	"shellscript",
	"powershell",
	"python",
	"ruby",
	"php",
	"java",
	"kotlin",
	"swift",
	"scala",
	"go",
	"rust",
	"c",
	"cpp",
	"csharp",
	"objective-c",
	"lua",
	"perl",
	"r",
	"sql",
	"yaml",
	"toml",
	"ini",
	"docker",
	"nginx",
	"graphql",
	"protobuf",
	"solidity",
	"wasm"
] as const;

/** 常见短写/历史别名 → 主 id（Shiki 未内置的别名在此归位） */
export const LANGUAGE_ALIASES: Record<string, string> = {
	"c++": "cpp",
	cplusplus: "cpp",
	"c#": "csharp",
	htm: "html",
	svg: "xml",
	sh: "bash",
	zsh: "bash",
	ksh: "bash",
	console: "bash",
	py: "python",
	rb: "ruby",
	rs: "rust",
	kt: "kotlin",
	yml: "yaml",
	md: "markdown",
	objc: "objective-c"
};

/** 常见语言标签文案，未命中回退原始小写名 */
export const LANGUAGE_LABELS: Record<string, string> = {
	javascript: "JavaScript",
	typescript: "TypeScript",
	jsx: "JSX",
	tsx: "TSX",
	json: "JSON",
	json5: "JSON5",
	jsonc: "JSON with Comments",
	html: "HTML",
	xml: "XML",
	css: "CSS",
	scss: "SCSS",
	less: "Less",
	vue: "Vue",
	svelte: "Svelte",
	markdown: "Markdown",
	bash: "Bash",
	shellscript: "Shell",
	powershell: "PowerShell",
	python: "Python",
	ruby: "Ruby",
	php: "PHP",
	java: "Java",
	kotlin: "Kotlin",
	swift: "Swift",
	scala: "Scala",
	go: "Go",
	rust: "Rust",
	c: "C",
	cpp: "C++",
	csharp: "C#",
	"objective-c": "Objective-C",
	lua: "Lua",
	perl: "Perl",
	r: "R",
	sql: "SQL",
	yaml: "YAML",
	toml: "TOML",
	ini: "INI",
	docker: "Docker",
	nginx: "Nginx",
	graphql: "GraphQL",
	protobuf: "Protocol Buffers",
	solidity: "Solidity",
	wasm: "WebAssembly",
	text: "Text"
};

/**
 * Shiki 语言注册表：显式列出每个语言的动态 import。
 *
 * 不用 `shiki/langs` 的 360 门全量注册表（会把名单内联进主包），
 * 也不用运行时模板 `import(\`@shikijs/langs/${id}\`)`（打包器无法静态分块，
 * 会退化为运行期变量拼接）。这里逐个显式声明，构建时按语言生成独立 chunk。
 */
/** 语言模块加载器：`import("@shikijs/langs/<id>")` 返回单条或数组注册 */
export type LanguageLoader = () => Promise<MaybeModule<MaybeArray<LanguageRegistration>>>;

export function buildLanguageRegistry(): Record<string, LanguageLoader> {
	return {
		javascript: () => import("@shikijs/langs/javascript").then((m) => m.default),
		typescript: () => import("@shikijs/langs/typescript").then((m) => m.default),
		jsx: () => import("@shikijs/langs/jsx").then((m) => m.default),
		tsx: () => import("@shikijs/langs/tsx").then((m) => m.default),
		json: () => import("@shikijs/langs/json").then((m) => m.default),
		json5: () => import("@shikijs/langs/json5").then((m) => m.default),
		jsonc: () => import("@shikijs/langs/jsonc").then((m) => m.default),
		html: () => import("@shikijs/langs/html").then((m) => m.default),
		xml: () => import("@shikijs/langs/xml").then((m) => m.default),
		css: () => import("@shikijs/langs/css").then((m) => m.default),
		scss: () => import("@shikijs/langs/scss").then((m) => m.default),
		less: () => import("@shikijs/langs/less").then((m) => m.default),
		vue: () => import("@shikijs/langs/vue").then((m) => m.default),
		svelte: () => import("@shikijs/langs/svelte").then((m) => m.default),
		markdown: () => import("@shikijs/langs/markdown").then((m) => m.default),
		shellscript: () => import("@shikijs/langs/shellscript").then((m) => m.default),
		powershell: () => import("@shikijs/langs/powershell").then((m) => m.default),
		python: () => import("@shikijs/langs/python").then((m) => m.default),
		ruby: () => import("@shikijs/langs/ruby").then((m) => m.default),
		php: () => import("@shikijs/langs/php").then((m) => m.default),
		java: () => import("@shikijs/langs/java").then((m) => m.default),
		kotlin: () => import("@shikijs/langs/kotlin").then((m) => m.default),
		swift: () => import("@shikijs/langs/swift").then((m) => m.default),
		scala: () => import("@shikijs/langs/scala").then((m) => m.default),
		go: () => import("@shikijs/langs/go").then((m) => m.default),
		rust: () => import("@shikijs/langs/rust").then((m) => m.default),
		c: () => import("@shikijs/langs/c").then((m) => m.default),
		cpp: () => import("@shikijs/langs/cpp").then((m) => m.default),
		csharp: () => import("@shikijs/langs/csharp").then((m) => m.default),
		"objective-c": () => import("@shikijs/langs/objective-c").then((m) => m.default),
		lua: () => import("@shikijs/langs/lua").then((m) => m.default),
		perl: () => import("@shikijs/langs/perl").then((m) => m.default),
		r: () => import("@shikijs/langs/r").then((m) => m.default),
		sql: () => import("@shikijs/langs/sql").then((m) => m.default),
		yaml: () => import("@shikijs/langs/yaml").then((m) => m.default),
		toml: () => import("@shikijs/langs/toml").then((m) => m.default),
		ini: () => import("@shikijs/langs/ini").then((m) => m.default),
		docker: () => import("@shikijs/langs/docker").then((m) => m.default),
		nginx: () => import("@shikijs/langs/nginx").then((m) => m.default),
		graphql: () => import("@shikijs/langs/graphql").then((m) => m.default),
		protobuf: () => import("@shikijs/langs/protobuf").then((m) => m.default),
		solidity: () => import("@shikijs/langs/solidity").then((m) => m.default),
		wasm: () => import("@shikijs/langs/wasm").then((m) => m.default)
	};
}

import type { BytemdPlugin } from "bytemd";
import remarkMath from "remark-math";
import type { KatexOptions } from "katex";

const block = "块级公式";
const blockText = "formula";
const inline = "行内公式";
const inlineText = "formula";

const en = { block, blockText, inline, inlineText };

export interface MathLocale {
	block: string;
	blockText: string;
	inline: string;
	inlineText: string;
}

export interface MathPluginOptions {
	locale?: Partial<MathLocale>;
	katexOptions?: KatexOptions;
}

/** katex 渲染选项 */
interface KatexRenderOptions extends KatexOptions {
	/** 是否以块级（居中、display 样式）渲染 */
	displayMode?: boolean;
	/** 解析失败时是否抛错 */
	throwOnError?: boolean;
}

/** katex 运行时实例（window.katex 由 Plugin.php 注入，或由动态导入提供） */
interface KaTeX {
	render(tex: string, element: HTMLElement, options?: KatexRenderOptions): void;
}

const icons = {
	Formula:
		'<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="none" viewBox="0 0 48 48"><path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="4" d="m40 9-3-3H8l18 18L8 42h29l3-3"/></svg>',
	Inline:
		'<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="none" viewBox="0 0 48 48"><path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="4" d="m37 9-3-3H8l17 18L8 42h26l3-3M5 24h10M33 24h10"/></svg>',
	Block:
		'<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="none" viewBox="0 0 48 48"><path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="4" d="m36 11-3-3H12l16 16-16 16h21l3-3M6 5v38M42 5v38"/></svg>'
};

function getMathActions(locale: MathLocale): NonNullable<BytemdPlugin["actions"]> {
	return [
		{
			icon: icons.Formula,
			handler: {
				type: "dropdown",
				actions: [
					{
						title: locale.inline,
						icon: icons.Inline,
						cheatsheet: `$${locale.inlineText}$`,
						handler: {
							type: "action",
							click({ wrapText, editor }) {
								wrapText("$");
								editor.focus();
							}
						}
					},
					{
						title: locale.block,
						icon: icons.Block,
						cheatsheet: `$$↵${locale.blockText}↵$$`,
						handler: {
							type: "action",
							click({ appendBlock, editor, codemirror }) {
								const { line } = appendBlock("$$\n\\TeX\n$$");
								editor.setSelection(codemirror.Pos(line + 1, 0), codemirror.Pos(line + 1, 4));
								editor.focus();
							}
						}
					}
				]
			}
		}
	];
}

/** 数学公式插件：remark-math 解析 + KaTeX 渲染 */
export default function math(options: MathPluginOptions = {}): BytemdPlugin {
	const locale: MathLocale = { ...en, ...options.locale };
	const katexOptions = options.katexOptions ?? {};
	/** 全局 katex（由 Plugin.php 注入到 window） */
	let katex = (window as unknown as { katex?: KaTeX }).katex;
	let pending: Promise<KaTeX> | null = null;

	const load = async (): Promise<KaTeX | undefined> => {
		if (katex) return katex;
		if (!pending) {
			pending = import("katex")
				.then((m) => {
					const instance = m.default as unknown as KaTeX;
					katex = instance;
					return instance;
				})
				.finally(() => {
					pending = null;
				});
		}
		return pending;
	};

	return {
		remark: (processor) => processor.use(remarkMath),
		viewerEffect({ markdownBody }: { markdownBody: HTMLElement }) {
			const renderMath = async (selector: string, displayMode: boolean) => {
				const els = markdownBody.querySelectorAll(selector);
				if (els.length === 0) return;
				const instance = await load();
				if (!instance) return;
				els.forEach((el) => {
					instance.render((el as HTMLElement).innerText, el as HTMLElement, {
						...katexOptions,
						throwOnError: false,
						displayMode
					});
				});
			};
			renderMath(".math.math-inline", false);
			renderMath(".math.math-display", true);
		},
		actions: getMathActions(locale)
	};
}

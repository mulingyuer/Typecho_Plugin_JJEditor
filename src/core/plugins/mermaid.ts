import type { BytemdPlugin } from "bytemd";
import type { MermaidConfig } from "mermaid";

const icons = {
	ChartGraph:
		'<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="none" viewBox="0 0 48 48"><path stroke="currentColor" stroke-linejoin="round" stroke-width="4" d="M17 6h14v9H17zM6 33h14v9H6zM28 33h14v9H28z"/><path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="4" d="M24 16v8M13 33v-9h22v9"/></svg>'
};

const classDiagram = "Class diagram";
const er = "Entity relationship diagram";
const flowchart = "Flow chart";
const gantt = "Gantt chart";
const mermaidLabel = "Mermaid diagrams";
const mindmap = "Mindmaps";
const pie = "Pie chart";
const sequence = "Sequence diagram";
const state = "State diagram";
const timeline = "Timeline";
const uj = "User journey diagram";

export interface MermaidLocale {
	class: string;
	er: string;
	flowchart: string;
	gantt: string;
	mermaid: string;
	mindmap: string;
	pie: string;
	sequence: string;
	state: string;
	timeline: string;
	uj: string;
}

const en: MermaidLocale = {
	class: classDiagram,
	er,
	flowchart,
	gantt,
	mermaid: mermaidLabel,
	mindmap,
	pie,
	sequence,
	state,
	timeline,
	uj
};

export interface MermaidPluginOptions extends MermaidConfig {
	locale?: Partial<MermaidLocale>;
}

interface MermaidInstance {
	initialize(config: MermaidConfig): void;
	render(id: string, text: string, element?: HTMLElement): Promise<{ svg: string }>;
}

/** 已处理标记，避免重复替换源码节点 */
const HANDLED_ATTR = "data-mermaid-handled";
/** 渲染容器 id 前缀 */
const CONTAINER_ID_PREFIX = "bytemd-mermaid-";
/** 全局自增，保证同一页面每次渲染 id 唯一 */
let containerSeq = 0;

/** 读取 window 上的依赖全局变量（避免与依赖包自身的 UMD 类型声明冲突） */
function readGlobal<K extends string, T>(key: K): T | undefined {
	return (window as unknown as Record<string, unknown>)[key] as T | undefined;
}

/** 从 code 节点解析 mermaid 源码文本 */
function readMermaidSource(code: HTMLElement): string {
	const lines = Array.from(code.querySelectorAll("span.line"));
	if (lines.length > 0) {
		return lines.map((line) => (line.textContent ?? "").replace(/\n$/, "")).join("\n");
	}
	return code.textContent ?? "";
}

export default function mermaid(options: MermaidPluginOptions = {}): BytemdPlugin {
	const { locale: _locale, ...mermaidConfig } = options;
	const locale: MermaidLocale = { ...en, ..._locale };
	let m: MermaidInstance | undefined = readGlobal<"mermaid", MermaidInstance>("mermaid");
	let pending: Promise<MermaidInstance | undefined> | null = null;
	let initialized = false;

	const load = async (): Promise<MermaidInstance | undefined> => {
		if (m) return m;
		if (!pending) {
			pending = import("mermaid")
				.then((c) => {
					const instance = c.default as unknown as MermaidInstance;
					m = instance;
					return instance;
				})
				.catch((error) => {
					console.warn("[Typecho_Plugin_JJEditor] Mermaid 加载失败，已保留源码：", error);
					return undefined;
				})
				.finally(() => {
					pending = null;
				});
		}
		return pending;
	};

	/**
	 * 渲染单个 mermaid 代码块。
	 *
	 * 渲染失败或依赖缺失时把 `<pre><code>` 源码放回原位，保证内容不丢失，
	 * 也不影响同页其它代码块与文章预览。
	 */
	const renderBlock = async (code: HTMLElement, instance: MermaidInstance) => {
		const pre = code.parentElement;
		if (!pre || !(pre instanceof HTMLPreElement)) return;
		if (pre.getAttribute(HANDLED_ATTR) === "1") return;

		const source = readMermaidSource(code).trim();
		if (!source) return;

		const container = document.createElement("div");
		container.className = "bytemd-mermaid";
		container.style.lineHeight = "initial";

		pre.setAttribute(HANDLED_ATTR, "1");
		pre.replaceWith(container);

		try {
			const id = `${CONTAINER_ID_PREFIX}${Date.now()}-${containerSeq++}`;
			const { svg } = await instance.render(id, source, container);
			container.innerHTML = svg;
		} catch (error) {
			console.warn("[Typecho_Plugin_JJEditor] Mermaid 渲染失败，已保留源码：", error);
			container.replaceWith(pre);
			pre.removeAttribute(HANDLED_ATTR);
		}
	};

	const actionItems: Array<{ title: string; code: string }> = [
		{
			title: locale.flowchart,
			code: `graph TD
Start --> Stop`
		},
		{
			title: locale.sequence,
			code: `sequenceDiagram
Alice->>John: Hello John, how are you?
John-->>Alice: Great!
Alice-)John: See you later!`
		},
		{
			title: locale.class,
			code: `classDiagram
Animal <|-- Duck
Animal <|-- Fish
Animal <|-- Zebra
Animal : +int age
Animal : +String gender
Animal: +isMammal()
Animal: +mate()
class Duck{
+String beakColor
+swim()
+quack()
}
class Fish{
-int sizeInFeet
-canEat()
}
class Zebra{
+bool is_wild
+run()
}`
		},
		{
			title: locale.state,
			code: `stateDiagram-v2
[*] --> Still
Still --> [*]

Still --> Moving
Moving --> Still
Moving --> Crash
Crash --> [*]`
		},
		{
			title: locale.er,
			code: `erDiagram
CUSTOMER ||--o{ ORDER : places
ORDER ||--|{ LINE-ITEM : contains
CUSTOMER }|..|{ DELIVERY-ADDRESS : uses`
		},
		{
			title: locale.uj,
			code: `journey
title My working day
section Go to work
Make tea: 5: Me
Go upstairs: 3: Me
Do work: 1: Me, Cat
section Go home
Go downstairs: 5: Me
Sit down: 5: Me`
		},
		{
			title: locale.gantt,
			code: `gantt
title A Gantt Diagram
dateFormat  YYYY-MM-DD
section Section
A task           :a1, 2014-01-01, 30d
Another task     :after a1  , 20d
section Another
Task in sec      :2014-01-12  , 12d
another task      : 24d`
		},
		{
			title: locale.pie,
			code: `pie title Pets adopted by volunteers
"Dogs" : 386
"Cats" : 85
"Rats" : 15`
		},
		{
			title: locale.mindmap,
			code: `mindmap
      Root
          A
            B
            C
    `
		},
		{
			title: locale.timeline,
			code: `timeline
      title History of Social Media Platform
      2002 : LinkedIn
      2004 : Facebook
           : Google
      2005 : Youtube
      2006 : Twitter
      `
		}
	];

	return {
		viewerEffect({ markdownBody }: { markdownBody: HTMLElement }) {
			void (async () => {
				const els = Array.from(markdownBody.querySelectorAll<HTMLElement>("pre > code.language-mermaid"));
				if (els.length === 0) return;
				const instance = await load();
				if (!instance) {
					// 依赖不可用时保留 pre>code 源码，不阻塞普通预览
					return;
				}
				if (!initialized) {
					initialized = true;
					instance.initialize(mermaidConfig);
				}
				for (const el of els) {
					await renderBlock(el, instance);
				}
			})().catch((error) => {
				console.warn("[Typecho_Plugin_JJEditor] Mermaid 预览处理失败：", error);
			});
		},
		actions: [
			{
				title: locale.mermaid,
				icon: icons.ChartGraph,
				cheatsheet: "```mermaid",
				handler: {
					type: "dropdown",
					actions: actionItems.map(({ title, code }) => ({
						title,
						handler: {
							type: "action",
							click({ editor, appendBlock, codemirror }) {
								const { line } = appendBlock("```mermaid\n" + code + "\n```");
								editor.setSelection(codemirror.Pos(line + 1, 0), codemirror.Pos(line + 1, code.split("\n").length));
								editor.focus();
							}
						}
					})),
					...locale
				}
			}
		]
	};
}

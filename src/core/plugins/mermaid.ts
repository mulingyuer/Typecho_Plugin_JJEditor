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

/** 读取 window 上的依赖全局变量（避免与依赖包自身的 UMD 类型声明冲突） */
function readGlobal<K extends string, T>(key: K): T | undefined {
	return (window as unknown as Record<string, unknown>)[key] as T | undefined;
}

export default function mermaid(options: MermaidPluginOptions = {}): BytemdPlugin {
	const { locale: _locale, ...mermaidConfig } = options;
	const locale: MermaidLocale = { ...en, ..._locale };
	let m = readGlobal<"mermaid", MermaidInstance>("mermaid");
	let pending: Promise<MermaidInstance> | null = null;

	const load = async (): Promise<MermaidInstance | undefined> => {
		if (m) return m;
		if (!pending) {
			pending = import("mermaid")
				.then((c) => {
					const instance = c.default as unknown as MermaidInstance;
					m = instance;
					return instance;
				})
				.finally(() => {
					pending = null;
				});
		}
		return pending;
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
			(async () => {
				const els = markdownBody.querySelectorAll("pre>code.language-mermaid");
				if (els.length === 0) return;
				const instance = await load();
				if (!instance) return;
				if (mermaidConfig) {
					instance.initialize(mermaidConfig);
				}
				els.forEach((el, i) => {
					const pre = el.parentElement;
					const source = el.textContent ?? "";
					const container = document.createElement("div");
					container.classList.add("bytemd-mermaid");
					container.style.lineHeight = "initial";
					pre?.replaceWith(container);
					instance
						.render(`bytemd-mermaid-${Date.now()}-${i}`, source, container)
						.then((svgCode) => {
							container.innerHTML = svgCode.svg;
						})
						.catch(() => {});
				});
			})();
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

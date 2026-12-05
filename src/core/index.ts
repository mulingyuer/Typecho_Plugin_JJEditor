/*
 * @Author: mulingyuer
 * @Date: 2023-08-27 01:21:30
 * @LastEditTime: 2024-05-05 01:37:21
 * @LastEditors: mulingyuer
 * @Description: 核心代码
 * @FilePath: /Typecho_Plugin_JJEditor/src/core/index.ts
 */
import { Editor } from "bytemd";
import "bytemd/dist/index.css";
import zhHans from "bytemd/locales/zh_Hans.json";
import gfm from "@bytemd/plugin-gfm";
import highlight from "./highlight";
import math from "./plugins/math";
import mediumZoom from "@bytemd/plugin-medium-zoom";
import mermaid from "./plugins/mermaid";
import { MATH_LOCALE, MERMAID_LOCALE } from "./language/zh";
import { FALLBACK_HIGHLIGHT_THEME, isHighlightThemeKey, resolveArticleHighlightKey } from "./constant/markdown";
import { resolveThemeId } from "./highlight";
import { HIGHLIGHT_THEME_CHANGE_EVENT } from "./highlight/theme-event";
import type { EditorConfig, Plugins } from "./types";
import image from "./plugins/image";

/** 默认文章主题 */
const DEFAULT_THEME = "juejin";
/** 只有 on 视为开启，其余一律按关闭处理，避免脏配置注入非法逻辑 */
const VALUE_ON = "on";
/** 标记插件动态创建的 link 元素与已初始化容器，便于重复初始化与清理 */
const LINK_OWNER_ATTR = "data-jj-editor";
/** 已初始化标记，用于重复构造检测与销毁 */
const INSTANCE_ATTR = "data-jj-editor";
/** 文章主题 CSS 在主题仓库中的目录（主题端 head 模板使用 /css/markdown/） */
const ARTICLE_CSS_PATH = "/css/markdown";

function requiredElement<T extends Element>(selector: string, label: string): T | null {
	const el = document.querySelector<T>(selector);
	if (!el) {
		console.error(`[Typecho_Plugin_JJEditor] 缺少必要元素：${label}（${selector}），编辑器已停止初始化`);
	}
	return el;
}

function normalizeSwitch(value: unknown): boolean {
	return value === VALUE_ON;
}

export class JJEditor {
	/** 默认的编辑器TextArea元素 */
	private defaultTextArea: HTMLTextAreaElement | null = null;
	/** 编辑器容器（已存在时属于旧实例，由本实例接管） */
	private editorContainer: HTMLDivElement | null = null;
	/** 当前文本 */
	private text: string = "";
	/** 掘金编辑器实例 */
	private editor: Editor | undefined;
	/** 编辑器插件配置数据（始终为默认值或解析后的合法配置） */
	private config: EditorConfig;
	/** 基础文章样式 */
	private baseLink = this.createLinkElement();
	/** 文章主题link元素 */
	private articleThemeLink = this.createLinkElement();
	/** 文章主题select元素 */
	private articleSelect: HTMLSelectElement | null = null;
	/** 代码高亮主题select元素 */
	private highlightSelect: HTMLSelectElement | null = null;
	/** 友链样式checkbox元素 */
	private linksStyleCheckBox: HTMLInputElement | null = null;
	/** 友链样式link元素 */
	private linksLink = this.createLinkElement();
	/** 是否已销毁 */
	private destroyed = false;
	/** 原生 textarea value setter */
	private originalTextareaSetter: ((value: string) => void) | null = null;
	/** textarea setter 拦截是否就绪 */
	private watchingTextarea = false;
	/** 字段/textarea/表单监听器，便于清理 */
	private fieldListeners: Array<{ target: EventTarget; type: string; listener: EventListener }> = [];
	/** 文章主题状态 */
	private articleTheme = DEFAULT_THEME;
	/** 代码高亮主题 key；空串表示由文章主题映射，非空为显式选择 */
	private highlightThemeKey = "";

	constructor() {
		this.config = this.createDefaultConfig();

		// 重复构造时接管现有容器：先清理旧实例痕迹，再由本实例重新初始化
		const existing = document.querySelector<HTMLElement>(`.jj-editor-container[${INSTANCE_ATTR}]`);
		if (existing) {
			console.warn("[Typecho_Plugin_JJEditor] 检测到重复初始化，正在清理旧实例");
			JJEditor.detach(existing);
		}

		this.defaultTextArea = requiredElement<HTMLTextAreaElement>("#text", "文章内容输入框");
		this.editorContainer = this.resolveEditorContainer();

		if (!this.defaultTextArea || !this.editorContainer) {
			// 缺少必要元素时停止初始化，保留原始 textarea
			return;
		}

		this.editorContainer.setAttribute(INSTANCE_ATTR, "1");
		this.articleSelect = document.querySelector('select[name="fields[markdownTheme]"]');
		this.highlightSelect = document.querySelector('select[name="fields[highlightTheme]"]');
		this.linksStyleCheckBox = document.querySelector('input[name="fields[openLinkStyle][]"]');

		Object.assign(this.config, this.getConfig());
		this.initPreviewStyle();
		this.initLinksPreviewStyle();
		this.initEditor();
		this.bindEvents();
	}

	/**
	 * 解析编辑器容器。
	 *
	 * Typecho 后台不渲染该容器，由 [public/js/init.js](../public/js/init.js) 创建；
	 * 页面脚本顺序异常、容器被移除或多次执行脚本时，这里兜底创建，避免直接失败。
	 */
	private resolveEditorContainer(): HTMLDivElement | null {
		const existing = document.querySelector<HTMLDivElement>(".jj-editor-container");
		if (existing) return existing;

		return requiredElement<HTMLDivElement>(".jj-editor-container", "编辑器容器");
	}

	/**
	 * 清理旧实例运行痕迹。
	 *
	 * 保留容器本身（旧实例自己的清理逻辑会移除它），只兜底清掉实例标记与动态样式。
	 */
	private static detach(container: HTMLElement): void {
		container.removeAttribute(INSTANCE_ATTR);
		// 旧实例已不在运行，清掉残留 DOM，保证新实例挂载到空容器
		container.innerHTML = "";
		document.querySelectorAll(`link[${LINK_OWNER_ATTR}]`).forEach((el) => el.remove());
	}

	private createDefaultConfig(): EditorConfig {
		return {
			rel: "",
			"default-theme": DEFAULT_THEME,
			"theme-href": "",
			"plugin-href": "",
			linkage: "off",
			math: "off",
			mermaid: "off"
		};
	}

	/** 获取编辑器插件配置数据；缺少 link 或属性非法时回退默认值 */
	private getConfig(): EditorConfig {
		const link = document.querySelector('link[rel="jj_editor"]');
		const config = this.createDefaultConfig();
		if (!link) return config;
		Array.from(link.attributes).forEach((attr) => {
			const key = attr.name as keyof EditorConfig;
			const val: EditorConfig[keyof EditorConfig] = attr.value;
			config[key] = val;
		});
		if (typeof config["default-theme"] === "string" && config["default-theme"].trim() === "") {
			config["default-theme"] = DEFAULT_THEME;
		}

		return config;
	}

	/** 插件列表：可选功能按配置收录，关闭时不进入依赖加载分支 */
	private createPlugins(): Plugins {
		const plugins: Plugins = [
			gfm(),
			highlight({
				theme: () => this.getCurrentHighlightKey(),
				scope: () => this.editorContainer ?? document,
				isCancelled: () => this.destroyed
			}),
			mediumZoom(),
			image({
				upload: () => {
					const button = this.nativeImageButton();
					if (!button || !button.isConnected) return false;
					button.click();
					return true;
				}
			})
		];

		if (this.isEnabled(this.config.math)) {
			plugins.push(math({ locale: MATH_LOCALE, katexOptions: {} }));
		}
		if (this.isEnabled(this.config.mermaid)) {
			plugins.push(mermaid({ locale: MERMAID_LOCALE }));
		}

		return plugins;
	}

	private isEnabled(value: string): boolean {
		return normalizeSwitch(value);
	}

	/** 初始化编辑器 */
	private initEditor() {
		this.text = this.readInitialValue();
		this.editor = new Editor({
			target: this.editorContainer as HTMLDivElement,
			props: {
				value: this.text,
				locale: zhHans,
				plugins: this.createPlugins()
			}
		});
		this.editor.$on("change", (event) => {
			if (this.destroyed) return;
			const value = event.detail.value;
			if (this.text === value || !this.editor) return;
			this.text = value;
			// 同步 Svelte 内部 value，驱动预览与状态栏重渲
			this.editor.$set({ value });
			this.syncEditorToTextarea();
		});
	}

	/** 绑定全局事件：textarea 监听、字段联动、表单提交 */
	private bindEvents() {
		this.installTextareaWatcher();
		this.defaultTextArea?.form?.addEventListener("submit", this.handleFormSubmit);
	}

	/** 读取初始值：只读取一次原始 textarea */
	private readInitialValue(): string {
		if (!this.defaultTextArea) return "";
		return this.defaultTextArea.value ?? "";
	}

	/** 编辑器 → textarea：只更新原始 textarea，绝不回写触发 setter 递归 */
	private syncEditorToTextarea() {
		const textarea = this.defaultTextArea;
		if (!textarea) return;
		if (textarea.value === this.text) return;
		if (this.originalTextareaSetter) {
			this.originalTextareaSetter.call(textarea, this.text);
		} else {
			textarea.value = this.text;
		}
	}

	/** textarea → 编辑器：仅真实差异时更新，保留光标位置 */
	private syncTextareaToEditor() {
		const textarea = this.defaultTextArea;
		if (!textarea || !this.editor) return;
		const value = textarea.value ?? "";
		if (this.text === value) return;
		this.text = value;
		this.editor.$set({ value });
	}

	/**
	 * 监听 textarea 值变化。
	 *
	 * 覆盖原生 value setter、input 与 change 三类赋值方式；
	 * 同步只写入另一侧，不做任何光标移动或焦点改动。
	 */
	private installTextareaWatcher() {
		const textarea = this.defaultTextArea;
		if (!textarea || this.watchingTextarea) return;
		this.watchingTextarea = true;

		const descriptor = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
		if (descriptor && typeof descriptor.set === "function") {
			this.originalTextareaSetter = descriptor.set;
			const self = this;
			const originalSetter = descriptor.set;
			try {
				Object.defineProperty(textarea, "value", {
					configurable: true,
					enumerable: descriptor.enumerable,
					get: descriptor.get,
					set(newValue: string) {
						const changed = this.value !== newValue;
						originalSetter.call(this, newValue);
						if (!changed || self.destroyed) return;
						self.syncTextareaToEditor();
					}
				});
			} catch {
				this.originalTextareaSetter = null;
			}
		}

		const onInput = () => {
			if (!this.destroyed) this.syncTextareaToEditor();
		};
		textarea.addEventListener("input", onInput);
		textarea.addEventListener("change", onInput);
		this.fieldListeners.push(
			{ target: textarea, type: "input", listener: onInput },
			{ target: textarea, type: "change", listener: onInput }
		);
	}

	/** 表单提交前确认 textarea 为最终值 */
	private handleFormSubmit = () => {
		if (this.destroyed) return;
		this.syncEditorToTextarea();
	};

	/** 取原生图片按钮；每次实时查询，避免持有过期引用 */
	private nativeImageButton(): HTMLElement | null {
		const el = document.getElementById("wmd-image-button");
		return el instanceof HTMLElement ? el : null;
	}

	/** 初始化预览样式（文章主题 + 联动的主题 CSS） */
	private initPreviewStyle() {
		const linked = this.isEnabled(this.config.linkage);
		this.articleTheme = this.readArticleTheme();
		this.highlightThemeKey = this.readHighlightKey();

		const baseHref = `${this.config["plugin-href"]}/css/base.css`;
		const articleThemeHref = linked
			? this.buildArticleThemeHref(this.articleTheme)
			: `${this.config["plugin-href"]}/css/juejin.css`;

		if (this.articleSelect) {
			this.bindFieldChange(this.articleSelect, () => this.handleArticleThemeChange(this.readArticleTheme()));
		}
		if (this.highlightSelect) {
			this.bindFieldChange(this.highlightSelect, () => this.handleHighlightThemeChange());
		}

		this.appendLink(this.baseLink, baseHref);
		this.appendLink(this.articleThemeLink, articleThemeHref);
	}

	/** 初始化友链预览样式 */
	private initLinksPreviewStyle() {
		this.appendLink(this.linksLink, "");
		if (!this.linksStyleCheckBox) return;
		const href = `${this.config["plugin-href"]}/css/links.css`;
		this.linksLink.setAttribute("href", this.linksStyleCheckBox.checked ? href : "");
		this.bindFieldChange(this.linksStyleCheckBox, () => {
			this.linksLink.setAttribute("href", this.linksStyleCheckBox?.checked ? href : "");
		});
	}

	/** 创建link元素 */
	private createLinkElement(href?: string, rel = "stylesheet"): HTMLLinkElement {
		const link = document.createElement("link");
		link.setAttribute("rel", rel);
		link.setAttribute("type", "text/css");
		link.setAttribute(LINK_OWNER_ATTR, "1");
		if (href) link.setAttribute("href", href);
		return link;
	}

	/** 插入（或复用）唯一样式元素 */
	private appendLink(link: HTMLLinkElement, href: string) {
		link.setAttribute("href", href);
		if (link.isConnected) return;
		document.head.appendChild(link);
	}

	/** 绑定字段变化并登记，便于销毁 */
	private bindFieldChange(target: HTMLElement, handler: () => void) {
		const listener = () => {
			if (this.destroyed) return;
			handler();
		};
		target.addEventListener("change", listener);
		this.fieldListeners.push({ target, type: "change", listener });
	}

	/** 拼接主题文章 CSS 地址 */
	private buildArticleThemeHref(theme: string): string {
		return `${this.config["theme-href"]}${ARTICLE_CSS_PATH}/${theme}.css`;
	}

	/** 读取文章主题（字段为空回退默认主题） */
	private readArticleTheme(): string {
		return this.normalizeTheme(this.articleSelect?.value ?? "", this.config["default-theme"]);
	}

	/**
	 * 读取代码高亮 key。
	 * 字段合法时以字段为准；空值（“无”或缺失）按文章主题映射；
	 * 未知/脏值统一回退默认掘金主题，避免预览拿到无效主题 id。
	 */
	private readHighlightKey(): string {
		const raw = (this.highlightSelect?.value ?? "").trim();
		if (raw !== "") {
			return isHighlightThemeKey(raw) ? raw : FALLBACK_HIGHLIGHT_THEME;
		}
		return resolveArticleHighlightKey(this.articleTheme);
	}

	/** 是否已有用户显式选择的代码块主题（空值与脏值都不算） */
	private hasExplicitHighlightTheme(): boolean {
		const raw = (this.highlightSelect?.value ?? "").trim();
		return raw !== "" && isHighlightThemeKey(raw);
	}

	/** 提供给高亮插件的当前主题 key；空值表示由文章主题映射 */
	private getCurrentHighlightKey(): string {
		return this.highlightThemeKey;
	}

	/** 归一化文章主题：空值回退默认主题 */
	private normalizeTheme(value: string, fallback: string): string {
		const theme = (value ?? "").trim();
		if (theme === "") return (fallback || DEFAULT_THEME).trim() || DEFAULT_THEME;
		return theme;
	}

	/**
	 * 文章主题切换。
	 * 只更新文章主题 CSS；代码高亮字段为空时按映射跟随，非空时保持用户选择。
	 */
	private handleArticleThemeChange(theme: string): void {
		const next = this.normalizeTheme(theme, this.config["default-theme"]);
		if (next === this.articleTheme) return;
		this.articleTheme = next;
		this.articleThemeLink.setAttribute("href", this.buildArticleThemeHref(next));

		if (this.hasExplicitHighlightTheme()) return;
		const mapped = resolveArticleHighlightKey(next);
		if (mapped === this.highlightThemeKey) return;
		this.highlightThemeKey = mapped;
		this.invalidateHighlight();
	}

	/** 代码高亮主题切换：只影响代码高亮，不改文章主题 */
	private handleHighlightThemeChange(): void {
		const next = this.readHighlightKey();
		if (next === this.highlightThemeKey) return;
		this.highlightThemeKey = next;
		this.invalidateHighlight();
	}

	getArticleTheme(): string {
		return this.articleTheme;
	}

	getHighlightTheme(articleTheme: string): string {
		return resolveArticleHighlightKey(articleTheme);
	}

	/** 当前代码高亮 key 对应的 Shiki 主题 id */
	resolveHighlightThemeId(): string {
		return resolveThemeId(this.getCurrentHighlightKey());
	}

	/**
	 * 主题切换后通知高亮预览重渲。
	 *
	 * 主题字段变化不改 Markdown 内容，bytemd 不会重跑 viewerEffect，
	 * 因此派发自定义事件，由高亮插件直接按新主题重渲。
	 */
	private invalidateHighlight(): void {
		this.editorContainer?.dispatchEvent(new CustomEvent(HIGHLIGHT_THEME_CHANGE_EVENT));
	}

	/**
	 * 释放资源：移除监听器、动态样式与自建容器，并销毁编辑器实例。
	 *
	 * 只清理插件自身创建的标记、元素与监听，不改动 Typecho 原生字段 DOM。
	 */
	destroy() {
		if (this.destroyed) return;
		this.destroyed = true;

		this.defaultTextArea?.form?.removeEventListener("submit", this.handleFormSubmit);

		this.fieldListeners.forEach(({ target, type, listener }) => {
			target.removeEventListener(type, listener);
		});
		this.fieldListeners = [];

		document.querySelectorAll(`link[${LINK_OWNER_ATTR}]`).forEach((el) => el.remove());

		try {
			this.editor?.destroy?.();
		} catch (error) {
			console.warn("[Typecho_Plugin_JJEditor] 销毁编辑器实例失败：", error);
		}
		this.editor = undefined;
		this.watchingTextarea = false;

		this.editorContainer?.removeAttribute(INSTANCE_ATTR);
		this.editorContainer = null;
	}

	/** 页面销毁前清理（供页面级调用） */
	dispose() {
		this.destroy();
	}
}

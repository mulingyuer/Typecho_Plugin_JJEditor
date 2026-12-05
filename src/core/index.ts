/*
 * @Author: mulingyuer
 * @Date: 2023-08-27 01:21:30
 * @LastEditTime: 2024-05-05 01:37:21
 * @LastEditors: mulingyuer
 * @Description: 核心代码
 * @FilePath: /Typecho_Plugin_JJEditor/src/core/index.ts
 * 怎么可能会有bug！！！
 */
import { Editor } from "bytemd";
import "bytemd/dist/index.css";
import zhHans from "bytemd/locales/zh_Hans.json";
import gfm from "@bytemd/plugin-gfm";
import highlight from "./plugins/highlight";
import math from "./plugins/math";
import mediumZoom from "@bytemd/plugin-medium-zoom";
import mermaid from "./plugins/mermaid";
import { MATH_LOCALE, MERMAID_LOCALE } from "./language/zh";
import { MARKDOWN_HIGHLIGHT_MAP } from "./constant/markdown";
import type { EditorConfig, Plugins } from "./types";
import image from "./plugins/image";

/** 默认文章主题 */
const DEFAULT_THEME = "juejin";

/** 标记插件动态创建的 link 元素，便于重复初始化与清理 */
const LINK_OWNER_ATTR = "data-jj-editor";

/** 缺少元素时给出可定位错误 */
function requiredElement<T extends Element>(selector: string, label: string): T | null {
	const el = document.querySelector<T>(selector);
	if (!el) {
		console.error(`[Typecho_Plugin_JJEditor] 缺少必要元素：${label}（${selector}），编辑器已停止初始化`);
	}
	return el;
}

export class JJEditor {
	/** 默认的编辑器TextArea元素 */
	private defaultTextArea: HTMLTextAreaElement | null = null;
	/** 编辑器容器 */
	private editorContainer: HTMLDivElement | null = null;
	/** 当前文本 */
	private text: string = "";
	/** 掘金编辑器实例 */
	private editor: Editor | undefined;
	/** 编辑器插件配置数据 */
	private config: EditorConfig = {
		rel: "",
		"default-theme": "",
		"theme-href": "",
		"plugin-href": "",
		linkage: "",
		math: "",
		mermaid: ""
	};
	/** 基础文章样式 */
	private baseLink = this.createLinkElement();
	/** 文章主题link元素 */
	private articleThemeLink = this.createLinkElement();
	// 文章主题select元素
	private articleSelect: HTMLSelectElement | null = null;
	/** 代码高亮主题link元素 */
	private highlightThemeLink = this.createLinkElement();
	// 代码高亮主题
	private highlightSelect: HTMLSelectElement | null = null;
	// 友链样式checkbox元素
	private linksStyleCheckBox: HTMLInputElement | null = null;
	// 友链样式link元素
	private linksLink = this.createLinkElement();
	/** 是否已销毁 */
	private destroyed = false;
	/** 原生 textarea value setter */
	private originalTextareaSetter: ((value: string) => void) | null = null;
	/** textarea setter 拦截是否就绪 */
	private watchingTextarea = false;
	/** 字段/textarea 监听器，便于清理 */
	private fieldListeners: Array<{ target: EventTarget; type: string; listener: EventListener }> = [];

	constructor() {
		// 重复初始化保护
		if (this.hasInitialized()) {
			console.warn("[Typecho_Plugin_JJEditor] 检测到重复初始化，已忽略");
			return;
		}
		this.defaultTextArea = requiredElement<HTMLTextAreaElement>("#text", "文章内容输入框");
		this.editorContainer = requiredElement<HTMLDivElement>(".jj-editor-container", "编辑器容器");

		if (!this.defaultTextArea || !this.editorContainer) {
			// 缺少必要元素时停止初始化，保留原始 textarea
			return;
		}

		this.editorContainer.dataset.jjEditor = "1";
		this.articleSelect = document.querySelector('select[name="fields[markdownTheme]"]');
		this.highlightSelect = document.querySelector('select[name="fields[highlightTheme]"]');

		Object.assign(this.config, this.getConfig());
		this.initPreviewStyle();
		this.initLinksPreviewStyle();
		this.initEditor();
	}

	/** 是否已初始化过 */
	private hasInitialized(): boolean {
		return document.querySelector(".jj-editor-container[data-jj-editor]") !== null;
	}

	/** 获取编辑器插件配置数据 */
	private getConfig(): EditorConfig {
		const link = document.querySelector('link[rel="jj_editor"]');
		const config: EditorConfig = {
			rel: "",
			"default-theme": "",
			"theme-href": "",
			"plugin-href": "",
			linkage: "",
			math: "",
			mermaid: ""
		};
		if (!link) return config;
		Array.from(link.attributes).forEach((attr) => {
			const key = attr.name as keyof EditorConfig;
			const val: EditorConfig[keyof EditorConfig] = attr.value;
			config[key] = val;
		});
		// 保底处理，防止默认主题为空
		if (typeof config["default-theme"] === "string" && config["default-theme"].trim() === "") {
			config["default-theme"] = "juejin";
		}

		return config;
	}

	/** 初始化编辑器 */
	private initEditor() {
		/** 插件处理 */
		const plugins: Plugins = [gfm(), highlight(), mediumZoom(), image()];
		// 是否解析数学公式
		if (this.config.math === "on") {
			plugins.push(math({ locale: MATH_LOCALE, katexOptions: {} }));
		}
		/** 是否开启mermaid 图表 */
		if (this.config.mermaid === "on") {
			plugins.push(mermaid({ locale: MERMAID_LOCALE }));
		}

		this.text = this.readInitialValue();
		//创建编辑器实例
		this.editor = new Editor({
			target: this.editorContainer as HTMLDivElement,
			props: {
				value: this.text,
				locale: zhHans,
				plugins
			}
		});
		//监听编辑器变化
		this.editor.$on("change", (event) => {
			this.text = event.detail.value;
			this.editor?.$set({ value: event.detail.value });
			this.syncEditorToTextarea();
		});
		// 监听 textarea 变化（原生 setter / input / 程序化赋值）
		this.installTextareaWatcher();
		// 表单提交前确保 textarea 为最终值
		this.defaultTextArea?.form?.addEventListener("submit", () => this.syncEditorToTextarea());
	}

	/** 读取初始值 */
	private readInitialValue(): string {
		if (!this.defaultTextArea) return "";
		return this.defaultTextArea.value ?? "";
	}

	/** 编辑器 → textarea：仅真实差异时更新 */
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

	/** textarea → 编辑器：仅真实差异时更新 */
	private syncTextareaToEditor() {
		const textarea = this.defaultTextArea;
		if (!textarea || !this.editor) return;
		const value = textarea.value ?? "";
		if (this.text === value) return;
		this.text = value;
		this.editor.$set({ value });
	}

	/**
	 * 监听 textarea 值变化
	 *
	 * 覆盖原生 value setter、input 与 change 三类赋值方式；
	 * 不做光标移动/定时器等副作用，避免打断正常输入。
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
						originalSetter.call(this, newValue);
						if (self.destroyed) return;
						self.syncTextareaToEditor();
					}
				});
			} catch (e) {
				this.originalTextareaSetter = null;
			}
		}

		const onInput = () => this.syncTextareaToEditor();
		textarea.addEventListener("input", onInput);
		textarea.addEventListener("change", onInput);
		this.fieldListeners.push(
			{ target: textarea, type: "input", listener: onInput },
			{ target: textarea, type: "change", listener: onInput }
		);
	}

	/** 初始化预览样式 */
	private initPreviewStyle() {
		const baseHref = `${this.config["plugin-href"]}/css/base.css`;
		let articleTheme = DEFAULT_THEME;
		// 如果没有联动使用插件自带的样式
		let articleThemeHref = `${this.config["plugin-href"]}/css/juejin.css`;
		let highlightTheme = DEFAULT_THEME;
		// 如果没有联动使用插件自带的样式
		let highlightThemeHref = `${this.config["plugin-href"]}/css/highlight_juejin.css`;
		//是否联动JJ主题
		if (this.config.linkage === "on") {
			if (this.articleSelect) {
				articleTheme = this.normalizeTheme(this.articleSelect.value, this.config["default-theme"]);
				// 主题切换：只更新对应 link，不重建编辑器
				this.bindFieldChange(this.articleSelect, () => {
					const aTheme = this.normalizeTheme(this.articleSelect!.value, this.config["default-theme"]);
					const href = `${this.config["theme-href"]}/static/css/markdown/${aTheme}.css`;
					this.articleThemeLink.setAttribute("href", href);
					// 如果用户没有指定代码高亮主题，采用主题配套的代码高亮
					if (this.highlightSelect && this.highlightSelect.value.trim() === "") {
						const hTheme = MARKDOWN_HIGHLIGHT_MAP[aTheme as keyof typeof MARKDOWN_HIGHLIGHT_MAP] ?? DEFAULT_THEME;
						const highlightHref = `${this.config["theme-href"]}/static/css/highlight/${hTheme}.css`;
						this.highlightThemeLink.setAttribute("href", highlightHref);
					}
				});
			}

			// 代码高亮主题
			if (this.highlightSelect) {
				highlightTheme = this.normalizeHighlight(this.highlightSelect.value, articleTheme);
				this.bindFieldChange(this.highlightSelect, () => {
					const theme = this.normalizeHighlight(
						this.highlightSelect!.value,
						this.normalizeTheme(this.articleSelect?.value ?? DEFAULT_THEME, this.config["default-theme"])
					);
					const href = `${this.config["theme-href"]}/static/css/highlight/${theme}.css`;
					this.highlightThemeLink.setAttribute("href", href);
				});
			}

			// 生成链接
			articleThemeHref = `${this.config["theme-href"]}/static/css/markdown/${articleTheme}.css`;
			highlightThemeHref = `${this.config["theme-href"]}/static/css/highlight/${highlightTheme}.css`;
		}

		// 插入 link 元素（单一实例，避免重复）
		this.appendLink(this.baseLink, baseHref);
		this.appendLink(this.articleThemeLink, articleThemeHref);
		this.appendLink(this.highlightThemeLink, highlightThemeHref);
	}

	/** 初始化友链预览样式 */
	private initLinksPreviewStyle() {
		this.linksStyleCheckBox = document.querySelector('input[name="fields[openLinkStyle][]"]');
		// 缺少友链字段时不注册监听
		this.appendLink(this.linksLink, "");
		if (!this.linksStyleCheckBox) return;
		const href = `${this.config["plugin-href"]}/css/links.css`;
		if (this.linksStyleCheckBox.checked) {
			this.linksLink.setAttribute("href", href);
		}
		this.bindFieldChange(this.linksStyleCheckBox, () => {
			// 取消选择时移除 href，与选中时保持同一实现
			this.linksLink.setAttribute("href", this.linksStyleCheckBox!.checked ? href : "");
		});
	}

	/** 创建link元素 */
	private createLinkElement(href?: string, rel = "stylesheet") {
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

	/** 归一化文章主题：空值/未知值回退 */
	private normalizeTheme(value: string, fallback: string): string {
		const theme = (value ?? "").trim();
		if (theme === "") return (fallback || DEFAULT_THEME).trim() || DEFAULT_THEME;
		return theme;
	}

	/** 归一化代码高亮主题：空值使用主题映射，未知值回退 juejin */
	private normalizeHighlight(value: string, articleTheme: string): string {
		const theme = (value ?? "").trim();
		if (theme === "") {
			return MARKDOWN_HIGHLIGHT_MAP[articleTheme as keyof typeof MARKDOWN_HIGHLIGHT_MAP] ?? DEFAULT_THEME;
		}
		return theme;
	}

	/**
	 * 释放资源：移除监听器、动态样式并销毁编辑器实例
	 *
	 * 仅清理插件自身创建的元素与监听，不改动 Typecho 原生 DOM。
	 */
	destroy() {
		if (this.destroyed) return;
		this.destroyed = true;

		this.fieldListeners.forEach(({ target, type, listener }) => {
			target.removeEventListener(type, listener);
		});
		this.fieldListeners = [];

		document.querySelectorAll(`link[${LINK_OWNER_ATTR}]`).forEach((el) => el.remove());

		try {
			this.editor?.destroy?.();
		} catch (e) {
			// ignore
		}
		this.editor = undefined;
		this.watchingTextarea = false;
	}

	/** 页面销毁前清理（供页面级调用） */
	dispose() {
		this.destroy();
	}
}

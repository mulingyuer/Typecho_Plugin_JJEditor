/*
 * @Author: mulingyuer
 * @Date: 2023-09-03 23:41:44
 * @LastEditTime: 2023-09-04 00:30:17
 * @LastEditors: mulingyuer
 * @Description: 类型声明
 * @FilePath: /Typecho_Plugin_JJEditor/src/core/types.ts
 * 怎么可能会有bug！！！
 */
import type { BytemdPlugin, BytemdViewerContext, EditorProps } from "bytemd";

/** 插件配置键名 */
export type EditorConfigKey = keyof EditorConfig;

/** 从 link[rel="jj_editor"] 读取的编辑器配置 */
export interface EditorConfig {
	/** 标识 */
	rel: string;
	/** 默认主题 */
	["default-theme"]: string;
	/** 主题链接前缀 */
	["theme-href"]: string;
	/** 插件链接前缀 */
	["plugin-href"]: string;
	/** 是否联动主题 */
	linkage: string;
	/** 是否开启数学公式 */
	math: string;
	/** 是否开启 mermaid 图表 */
	mermaid: string;
}

/** viewer effect 入参 */
export type ViewerEffectArgs = BytemdViewerContext;

/** viewer effect 形式的自定义插件 */
export type ViewerEffectPlugin = Required<Pick<BytemdPlugin, "viewerEffect">>;

/** 插件数组项 */
export type PluginsItem = NonNullable<EditorProps["plugins"]>[number];

/** 插件数组 */
export type Plugins = PluginsItem[];

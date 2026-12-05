/*
 * @Author: mulingyuer
 * @Date: 2024-05-05 01:00:56
 * @LastEditTime: 2024-05-05 01:16:17
 * @LastEditors: mulingyuer
 * @Description: typecho图片插入
 * @FilePath: /Typecho_Plugin_JJEditor/src/core/plugins/image.ts
 */
import type { BytemdPlugin } from "bytemd";

/** Typecho 原生「图片」按钮 id；后台用 LI 承载，这里按 HTMLElement 定位 */
const NATIVE_IMAGE_BUTTON_ID = "wmd-image-button";

export interface ImagePluginOptions {
	/**
	 * 触发原生图片选择器。
	 * 返回 false 表示原生入口不可用，此时不产生任何 Markdown 插入。
	 */
	upload?: () => boolean;
}

/** 实时取原生图片按钮，避免缓存过期引用（Typecho 后台用 LI 承载，不要求 button 标签） */
function getNativeImageButton(): HTMLElement | null {
	const el = document.getElementById(NATIVE_IMAGE_BUTTON_ID);
	return el instanceof HTMLElement ? el : null;
}

export default function image(options: ImagePluginOptions = {}): BytemdPlugin {
	const icon =
		'<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="none" viewBox="0 0 48 48"><path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="4" d="M5 10a2 2 0 0 1 2-2h34a2 2 0 0 1 2 2v28a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V10Z" clip-rule="evenodd"></path><path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="4" d="M14.5 18a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" clip-rule="evenodd"></path><path stroke="currentColor" stroke-linejoin="round" stroke-width="4" d="m15 24 5 4 6-7 17 13v4a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-4l10-10Z"></path></svg>';

	const triggerUpload = (): void => {
		if (options.upload) {
			if (options.upload()) return;
			console.warn("[Typecho_Plugin_JJEditor] 原生图片入口不可用，已取消插入");
			return;
		}

		const button = getNativeImageButton();
		if (!button || !button.isConnected) {
			console.warn("[Typecho_Plugin_JJEditor] 未找到已连接的原生图片按钮，已取消插入");
			return;
		}
		button.click();
	};

	return {
		actions: [
			{
				title: "图片",
				icon: icon,
				handler: {
					type: "action",
					click() {
						triggerUpload();
					}
				}
			}
		]
	};
}

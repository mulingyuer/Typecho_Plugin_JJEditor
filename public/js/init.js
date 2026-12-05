/*
 * @Author: mulingyuer
 * @Date: 2023-08-27 15:43:15
 * @LastEditTime: 2023-08-27 15:43:15
 * @LastEditors: mulingyuer
 * @Description: init
 * @FilePath: /Typecho_Plugin_JJEditor/public/init.js
 * 怎么可能会有bug！！！
 */
(function () {
	var textarea = document.getElementById("text");
	if (!textarea) {
		// 非编辑页或 DOM 尚未就绪：静默退出，不影响 Typecho 原生编辑器
		return;
	}
	// 已初始化则不重复插入容器
	if (textarea.parentElement && textarea.parentElement.querySelector(".jj-editor-container")) {
		return;
	}
	var div = document.createElement("div");
	div.classList.add("jj-editor-container");
	textarea.after(div);
})();

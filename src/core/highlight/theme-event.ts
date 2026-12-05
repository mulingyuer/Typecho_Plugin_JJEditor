/**
 * 预览重渲事件名。
 *
 * 主题字段切换时 Markdown 内容不变，bytemd 的 viewer 组件不会重跑
 * viewerEffect；由编辑器核心派发该事件，通知高亮模块用新主题重渲。
 */
export const HIGHLIGHT_THEME_CHANGE_EVENT = "jj-editor:highlight-theme-change";

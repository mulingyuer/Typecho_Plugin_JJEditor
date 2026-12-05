<?php
namespace TypechoPlugin\Typecho_Plugin_JJEditor;

use Typecho\Plugin\PluginInterface;
use Typecho\Widget\Helper\Form;
use Typecho\Widget\Helper\Form\Element\Checkbox;
use Typecho\Widget\Helper\Form\Element\Radio;
use Typecho\Widget\Helper\Layout;

if (!defined('__TYPECHO_ROOT_DIR__')) {
    exit;
}

/**
 * 掘金编辑器
 *
 * @package Typecho_Plugin_JJEditor
 * @author mulingyuer
 * @version 1.3.1
 * @link https://github.com/mulingyuer/Typecho_Plugin_JJEditor
 */
class Plugin implements PluginInterface
{
    /** 插件配置键 */
    private const CONFIG_LINKAGE = 'linkage';
    private const CONFIG_MATH = 'math';
    private const CONFIG_MERMAID = 'mermaid';

    /** 开关允许的值 */
    private const VALUE_ON = 'on';
    private const VALUE_OFF = 'off';

    /** 插件目录名（相对 usr/plugins） */
    private const PLUGIN_DIR = 'Typecho_Plugin_JJEditor';

    /** 默认文章主题 */
    private const DEFAULT_THEME = 'juejin';

    /**
     * 激活插件方法,如果激活失败,直接抛出异常
     */
    public static function activate()
    {
        // 自定义header
        \Typecho\Plugin::factory('admin/header.php')->header = [__CLASS__, 'header'];

        // footer插入脚本
        \Typecho\Plugin::factory('admin/footer.php')->begin = [__CLASS__, 'footer'];

        // 独立页面插入自定义字段（该 Hook 在文章页与独立页面编辑页都会触发）
        \Typecho\Plugin::factory('Widget_Contents_Page_Edit')->getDefaultFieldItems = __CLASS__ . '::addFields';

        return _t("插件已启用");
    }

    /**
     * 禁用插件方法,如果禁用失败,直接抛出异常
     *
     * Typecho 的 Plugin::deactivate() 会移除本插件注册的全部 Hook，
     * 因此这里不需要再手动注销，返回提示即可。
     */
    public static function deactivate()
    {
        return _t("插件已禁用");
    }

    /**
     * 获取插件配置面板
     *
     * @param Form $form 配置面板
     */
    public static function config(Form $form)
    {
        /** 是否与JJ主题联动样式 */
        $linkage = new Radio('linkage', array('on' => _t('联动'), 'off' => _t('不联动')), 'off', _t('是否与 <a href="https://github.com/mulingyuer/Typecho_Theme_JJ" target="_blank">JJ主题</a> 联动样式'), _t('注意：联动样式只会在编辑器的预览框生效。'));
        $form->addInput($linkage);
        /** 是否开启计算公式预览 */
        $math = new Radio('math', array('on' => _t('开启'), 'off' => _t('关闭')), 'off', _t('是否开启预览计算公式'), _t('注意：开启该功能会加载计算公式依赖，如果服务器网络不好，在无缓存情况下会导致编辑器不会马上加载出来！'));
        $form->addInput($math);
        /** 是否开启mermaid 图表 */
        $mermaid = new Radio('mermaid', array('on' => _t('开启'), 'off' => _t('关闭')), 'off', _t('是否开启mermaid 图表'), _t('注意：开启该功能会加载计算公式依赖，如果服务器网络不好，在无缓存情况下会导致编辑器不会马上加载出来！'));
        $form->addInput($mermaid);
    }

    /**
     * 个人用户的配置面板
     *
     * @param Form $form
     */
    public static function personalConfig(Form $form)
    {
    }

    /**
     * 插件实现方法
     *
     * @access public
     * @return void
     */
    public static function render()
    {
    }

    /** 自定义header */
    public static function header($header)
    {
        if (!self::isEditPage()) {
            return $header;
        }

        // 主样式是编辑器可用前提；缺失时给出可定位诊断而不是静默失败
        if (!self::resourceExists('dist/style.css', false) || !self::resourceExists('dist/jj_editor.js', false)) {
            return $header . self::diagnosticComment('dist/style.css 或 dist/jj_editor.js 缺失，请确认已执行构建');
        }

        // 主脚本是编辑器入口；缺失时不注入任何可选资源，避免半加载
        if (!self::resourceExists('dist/js/init.js', false)) {
            return $header . self::diagnosticComment('dist/js/init.js 缺失，编辑器不会初始化');
        }

        return $header . self::getEditorCSS();
    }

    /** 自定义footer */
    public static function footer()
    {
        if (!self::isEditPage()) {
            return;
        }

        echo self::getEditorModule();
    }

    /**
     * 判断当前请求是否为文章/独立页面编辑页
     *
     * 依据真实执行脚本（SCRIPT_NAME / PHP_SELF / CLI 参数）为主，兼容站点子目录部署；
     * 仅在脚本路径无法取得时回退到请求 URL。
     *
     * @return bool
     */
    public static function isEditPage(): bool
    {
        $path = self::resolveRequestPath();

        if ($path === null) {
            try {
                $path = (string) \Typecho\Request::getInstance()->getRequestUrl();
            } catch (\Throwable $e) {
                return false;
            }
        }

        return self::matchEditScript($path);
    }

    /**
     * 解析当前请求的脚本路径
     *
     * @return string|null 以 / 开头、不含查询串的脚本路径；无法解析时返回 null
     */
    public static function resolveRequestPath(): ?string
    {
        $adminDir = defined('__TYPECHO_ADMIN_DIR__') ? __TYPECHO_ADMIN_DIR__ : '/admin/';
        $adminDir = '/' . trim($adminDir, '/') . '/';
        $prefix = defined('__TYPECHO_URL_PREFIX__') ? (string) __TYPECHO_URL_PREFIX__ : '';

        $candidates = [];

        // 1. 真实执行的脚本（最可靠，子目录/PathInfo 场景下依然正确）
        $request = \Typecho\Request::getInstance();
        foreach (['SCRIPT_NAME', 'PHP_SELF'] as $serverKey) {
            $script = null;
            try {
                $script = $request->getServer($serverKey);
            } catch (\Throwable $e) {
                // ignore
            }
            if (is_string($script) && $script !== '') {
                $normalized = self::normalizeUrlPrefix($script, $prefix);
                // CLI / 测试脚本本身就在插件目录等未知路径，统一交给严格匹配判定
                $candidates[] = $normalized;
            }
        }

        // 2. 回退：请求 URL（脚本路径不可用时）
        try {
            $requestUri = $request->getServer('REQUEST_URI');
            if (is_string($requestUri) && $requestUri !== '') {
                $path = parse_url($requestUri, PHP_URL_PATH);
                if (is_string($path) && $path !== '') {
                    $candidates[] = self::normalizeUrlPrefix($path, $prefix);
                }
            }
        } catch (\Throwable $e) {
            // ignore
        }

        foreach ($candidates as $candidate) {
            $matched = self::matchEditScriptInAdmin($candidate, $adminDir);
            if ($matched !== null) {
                return $matched;
            }
        }

        return null;
    }

    /**
     * 去掉站点 URL 前缀并统一成绝对路径形式
     *
     * @param string $path 原始路径
     * @param string $prefix __TYPECHO_URL_PREFIX__ 去掉 scheme/host 后的前缀
     * @return string 以 / 开头的路径
     */
    private static function normalizeUrlPrefix(string $path, string $prefix): string
    {
        if ($prefix !== '' && strncmp($path, $prefix, strlen($prefix)) === 0) {
            $path = substr($path, strlen($prefix));
        }
        if ($path === '') {
            return '/';
        }
        return $path[0] === '/' ? $path : '/' . $path;
    }

    /**
     * 严格匹配「后台目录下的编辑脚本」
     *
     * @param string $path 以 / 开头的脚本路径
     * @param string $adminDir 后台目录前缀（形如 /admin/）
     * @return string|null 命中返回归一化路径，否则 null
     */
    private static function matchEditScriptInAdmin(string $path, string $adminDir): ?string
    {
        if ($path === '' || $path[0] !== '/' || strncmp($path, $adminDir, strlen($adminDir)) !== 0) {
            return null;
        }

        $remain = substr($path, strlen($adminDir));
        if ($remain === '' || str_contains($remain, '/') || !self::isEditScriptPath($remain)) {
            return null;
        }

        return '/' . trim($adminDir, '/') . '/' . $remain;
    }

    /**
     * 判断路径是否为编辑页脚本（忽略查询串，只比较文件名）
     *
     * @param string $path 脚本路径
     * @return bool
     */
    public static function isEditScriptPath(string $path): bool
    {
        $script = basename(strtok($path, '?'));
        return $script === 'write-post.php' || $script === 'write-page.php';
    }

    /**
     * 判断路径是否为编辑页脚本（用于兜底 URL 匹配，不强制要求后台目录）
     *
     * @param string $path 脚本路径
     * @return bool
     */
    private static function matchEditScript(string $path): bool
    {
        return self::isEditScriptPath($path);
    }

    /**
     * 读取并规范化插件配置
     *
     * 配置缺失或残留脏数据时返回全默认值（on/off/off 之外的值一律回退 off），
     * 避免 Widget_Options::plugin() 抛异常阻断后台。
     *
     * @return array{linkage:string,math:string,mermaid:string}
     */
    public static function getConfig(): array
    {
        $config = [
            self::CONFIG_LINKAGE => self::VALUE_OFF,
            self::CONFIG_MATH => self::VALUE_OFF,
            self::CONFIG_MERMAID => self::VALUE_OFF,
        ];

        try {
            $stored = \Typecho_Widget::widget('Widget_Options')->plugin(self::PLUGIN_DIR);
            foreach (array_keys($config) as $key) {
                $config[$key] = self::normalizeSwitch($stored->{$key} ?? null);
            }
        } catch (\Throwable $e) {
            // 首次启用/配置被清空时保持默认
        }

        return $config;
    }

    /**
     * 归一化开关值：仅接受 on，其余一律 off
     *
     * @param mixed $value
     * @return string
     */
    public static function normalizeSwitch($value): string
    {
        return $value === self::VALUE_ON ? self::VALUE_ON : self::VALUE_OFF;
    }

    /**
     * 插件目录绝对路径（结尾带 /）
     *
     * @return string
     */
    private static function pluginDir(): string
    {
        // 安装结构：插件根目录下 Plugin.php 与 dist/ 同级；仅开发仓库中本文件位于 src/，
        // 构建时会复制到发布包插件根目录，因此向上两级即可得到插件根。
        $base = defined('__TYPECHO_ROOT_DIR__') ? __TYPECHO_ROOT_DIR__ : dirname(__DIR__, 2);
        return rtrim($base, '/\\') . '/usr/plugins/' . self::PLUGIN_DIR . '/';
    }

    /**
     * 插件资源 URL 前缀（去除尾部斜杠后统一拼接，绝不产生 //）
     *
     * @return string
     */
    private static function pluginAssetUrl(): string
    {
        return rtrim((string) \Typecho_Widget::widget('Widget_Options')->pluginUrl, '/') . '/' . self::PLUGIN_DIR;
    }

    /**
     * 主题资源 URL 前缀
     *
     * @return string
     */
    private static function themeAssetUrl(): string
    {
        return rtrim((string) \Typecho_Widget::widget('Widget_Options')->themeUrl, '/');
    }

    /**
     * 插件资源是否存在于本地
     *
     * @param string $relative 相对插件根目录的路径
     * @param bool $silent 为 true 时抑制不存在日志
     * @return bool
     */
    private static function resourceExists(string $relative, bool $silent = true): bool
    {
        $relative = ltrim(str_replace('\\', '/', $relative), '/');
        if ($relative === '' || str_contains($relative, '..')) {
            return false;
        }

        $full = self::pluginDir() . $relative;
        if (is_file($full)) {
            return true;
        }

        if (!$silent) {
            // 仅记录一次，避免每个后台请求刷屏
            if (defined('__TYPECHO_DEBUG__') && __TYPECHO_DEBUG__) {
                error_log('[Typecho_Plugin_JJEditor] missing resource: ' . $relative);
            }
        }

        return false;
    }

    /**
     * 输出可定位的诊断 HTML 注释
     *
     * @param string $message
     * @return string
     */
    private static function diagnosticComment(string $message): string
    {
        return "\n<!-- [Typecho_Plugin_JJEditor] " . htmlspecialchars($message, ENT_QUOTES) . " -->\n";
    }

    /**
     * 获取编辑器 css 样式
     *
     * @return string
     */
    public static function getEditorCSS()
    {
        $config = self::getConfig();
        $pluginHref = self::pluginAssetUrl() . '/dist';
        $themeHref = self::themeAssetUrl();
        $defaultTheme = self::getDefaultTheme();

        $style = self::generatedLink($pluginHref . '/style.css');

        // 公式样式为可选资源：不存在时不阻断主编辑器
        if ($config['math'] === self::VALUE_ON && self::resourceExists('dist/katex/katex.min.css', false)) {
            $style .= self::generatedLink($pluginHref . '/katex/katex.min.css');
        }

        // config：属性值全部编码，避免配置值污染 DOM
        $attrs = [
            'default-theme' => $defaultTheme,
            'theme-href' => $themeHref,
            'plugin-href' => $pluginHref,
            'linkage' => $config['linkage'],
            'math' => $config['math'],
            'mermaid' => $config['mermaid'],
        ];

        $attrHtml = '';
        foreach ($attrs as $name => $value) {
            $attrHtml .= ' ' . $name . '="' . htmlspecialchars((string) $value, ENT_QUOTES) . '"';
        }

        return $style . '<link rel="jj_editor"' . $attrHtml . '>';
    }

    /**
     * 获取编辑器模块脚本
     *
     * 预览高亮使用 Shiki 运行时，语言/主题按需动态 import，因此主入口为 ESM。
     *
     * @return string
     */
    public static function getEditorModule()
    {
        $config = self::getConfig();
        $pluginHref = self::pluginAssetUrl() . '/dist';

        $init = '<script src="' . htmlspecialchars($pluginHref . '/js/init.js', ENT_QUOTES) . '"></script>';

        // 公式、mermaid 依赖仍由传统脚本注入，保持与 optional 逻辑一致
        $deps = '';
        if ($config['math'] === self::VALUE_ON && self::resourceExists('dist/katex/katex.min.js', false)) {
            $deps .= self::generatedScript($pluginHref . '/katex/katex.min.js');
        }
        if ($config['mermaid'] === self::VALUE_ON && self::resourceExists('dist/js/mermaid.min.js', false)) {
            $deps .= self::generatedScript($pluginHref . '/js/mermaid.min.js');
        }

        // 主入口为 ESM（Shiki 语言/主题必须按需 import）
        $entry = '<script type="module" src="' . htmlspecialchars($pluginHref . '/jj_editor.js', ENT_QUOTES) . '"></script>';

        return $init . $deps . $entry;
    }

    /**
     * 获取默认文章主题
     *
     * @return string
     */
    private static function getDefaultTheme(): string
    {
        $theme = \Typecho_Widget::widget('Widget_Options')->defaultMarkdownTheme;
        $theme = is_string($theme) ? trim($theme) : '';
        return $theme !== '' ? $theme : self::DEFAULT_THEME;
    }

    /** 生成link元素脚本 */
    public static function generatedLink($href)
    {
        return '<link rel="stylesheet" href="' . htmlspecialchars((string) $href, ENT_QUOTES) . '">';
    }

    /** 生成script元素脚本 */
    public static function generatedScript($src)
    {
        return '<script src="' . htmlspecialchars((string) $src, ENT_QUOTES) . '"></script>';
    }

    /**
     * 添加自定义字段
     *
     * 该 Hook 在文章页与独立页面编辑页都会触发。友链字段只对独立页面有意义，
     * 因此这里无条件添加，由前端按页面类型决定是否读取。
     *
     * 「文章主题」`markdownTheme` 与「文章代码块主题」`highlightTheme` 由
     * Typecho_Theme_JJ 注入（见其 functions/utils.php），插件只读取、不重复注册，
     * 避免同名字段出现两份导致前台取值不确定。
     *
     * @param Layout $layout
     */
    public static function addFields($layout)
    {
        // 是否启用友链样式（默认关闭）
        $openLinkStyle = new Checkbox(
            'openLinkStyle',
            ['open' => _t('开启')],
            [],
            _t('是否启用友链样式'),
            _t('启用后可预览友链样式效果，仅友链页启用即可。')
        );

        // 直接承载元素，Typecho 会按 fields[openLinkStyle][] 写入并生成唯一 ID
        $layout->addItem($openLinkStyle);
    }

}

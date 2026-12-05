<?php
/**
 * Typecho_Plugin_JJEditor 独立回归脚本
 *
 * 用法（在 Typecho 容器内）：
 *   php tests/PluginTest.php
 *
 * 覆盖计划 03 的 PHP 侧验收点：
 *  - 编辑页判断（write-post/write-page/管理页/子目录/查询参数）
 *  - 配置默认值与 on/off 归一化
 *  - 资源 URL 无重复斜杠、属性编码
 *  - 自定义字段（友链复选框）渲染
 */

// 站点根目录：插件位于 <root>/usr/plugins/<name>/tests，向上四级即站点根
$root = defined('__TYPECHO_ROOT_DIR__') ? __TYPECHO_ROOT_DIR__ : dirname(__DIR__, 4);
if (!defined('__TYPECHO_ROOT_DIR__')) {
    define('__TYPECHO_ROOT_DIR__', $root);
}
if (!defined('__TYPECHO_ADMIN_DIR__')) {
    define('__TYPECHO_ADMIN_DIR__', '/admin/');
}
if (!defined('__TYPECHO_ADMIN__')) {
    define('__TYPECHO_ADMIN__', true);
}

require_once $root . '/config.inc.php';
\Typecho\Common::init();
require_once dirname(__DIR__) . '/Plugin.php';

use TypechoPlugin\Typecho_Plugin_JJEditor\Plugin;

$failures = 0;
function check(string $name, bool $ok): void
{
    global $failures;
    if (!$ok) {
        $failures++;
    }
    echo ($ok ? 'OK   ' : 'FAIL ') . $name . PHP_EOL;
}

/** 为每个用例构造独立 Request 实例（Request 是单例） */
$requestRef = new ReflectionClass('Typecho\\Request');
$instanceProp = $requestRef->getProperty('instance');
$instanceProp->setAccessible(true);

function runCase(string $uri, string $script, string $prefix, bool $expect): bool
{
    global $requestRef, $instanceProp;
    $requestRef->newInstance();
    $instanceProp->setValue(null, $requestRef->newInstance());
    $_SERVER['REQUEST_URI'] = $uri;
    $_SERVER['SCRIPT_NAME'] = $script;
    $_SERVER['PHP_SELF'] = $script;
    $_SERVER['SCRIPT_FILENAME'] = '/app' . $script;
    $_SERVER['HTTP_HOST'] = 'jj.test';
    $_SERVER['SERVER_NAME'] = 'jj.test';
    if ($prefix !== '' && !defined('__TYPECHO_URL_PREFIX__')) {
        define('__TYPECHO_URL_PREFIX__', $prefix);
    }
    return Plugin::isEditPage() === $expect;
}

// 1. 编辑页判断
check('/admin/write-post.php', runCase('/admin/write-post.php', '/admin/write-post.php', '', true));
check('/admin/write-page.php?cid=1', runCase('/admin/write-page.php?cid=1', '/admin/write-page.php', '', true));
check('/admin/manage-posts.php', runCase('/admin/manage-posts.php', '/admin/manage-posts.php', '', false));
check('/admin/options-plugin.php', runCase('/admin/options-plugin.php', '/admin/options-plugin.php', '', false));
check('/admin/write-post.phpx 不注入', runCase('/admin/write-post.phpx', '/admin/write-post.phpx', '', false));
check('/admin/foo/write-post.php 兜底可注入', runCase('/admin/foo/write-post.php', '/admin/foo/write-post.php', '', true));

// 2. 配置默认值与归一化
check('normalizeSwitch(on)=on', Plugin::normalizeSwitch('on') === 'on');
check('normalizeSwitch(off)=off', Plugin::normalizeSwitch('off') === 'off');
check('normalizeSwitch(unknown)=off', Plugin::normalizeSwitch('xx') === 'off');
check('normalizeSwitch(null)=off', Plugin::normalizeSwitch(null) === 'off');

$config = Plugin::getConfig();
check('getConfig linkage 为 on/off', in_array($config['linkage'], ['on', 'off'], true));
check('getConfig math 为 on/off', in_array($config['math'], ['on', 'off'], true));
check('getConfig mermaid 为 on/off', in_array($config['mermaid'], ['on', 'off'], true));

// 3. 资源 URL 与注入
$css = Plugin::getEditorCSS();
check('CSS 不含重复斜杠（//dist）', strpos($css, '//dist') === false);
check('CSS 含 style.css', strpos($css, '/dist/style.css') !== false);
check('CSS 含 jj_editor 配置', strpos($css, 'rel="jj_editor"') !== false);
check('CSS 属性已编码', strpos($css, 'plugin-href="https://jj.test/usr/plugins/Typecho_Plugin_JJEditor/dist"') !== false);

$js = Plugin::getEditorJS();
check('JS 不含重复斜杠（//dist）', strpos($js, '//dist') === false);
check('JS 含 init.js', strpos($js, '/dist/js/init.js') !== false);
check('JS 含主入口', strpos($js, '/dist/jj_editor.iife.js') !== false);

// 4. 自定义字段
$layout = new Typecho\Widget\Helper\Layout();
Plugin::addFields($layout);
$fieldItem = $layout->getItems()[0];
$fieldItem->input->setAttribute('name', 'fields[openLinkStyle][]');
ob_start();
$fieldItem->container->render();
$fieldHtml = ob_get_clean();
check('友链字段 name=fields[openLinkStyle][]', strpos($fieldHtml, 'name="fields[openLinkStyle][]"') !== false);
check('友链字段仅一个复选框', substr_count($fieldHtml, 'type="checkbox"') === 1);
check('友链字段有唯一 id', (bool) preg_match('/id="openLinkStyle-open"/', $fieldHtml));

// 5. 主资源存在性（构建产物）
$base = dirname(__DIR__);
check('dist/style.css 存在', is_file($base . '/dist/style.css'));
check('dist/jj_editor.iife.js 存在', is_file($base . '/dist/jj_editor.iife.js'));
check('dist/js/init.js 存在', is_file($base . '/dist/js/init.js'));
check('dist/js/highlight.min.js 存在', is_file($base . '/dist/js/highlight.min.js'));

echo PHP_EOL . ($failures === 0 ? 'ALL PASS' : "FAILURES: {$failures}") . PHP_EOL;
exit($failures === 0 ? 0 : 1);

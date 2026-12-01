<?php
declare(strict_types=1);

// 线上同源抓取代理：与本地 server.py 的 /api/fetch  behaviour 保持一致。
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');

const MAX_BYTES = 2000000;
const TIMEOUT = 15;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 ArenaDemo/1.0';

function fail(int $code, string $message): void
{
    http_response_code($code);
    header('Content-Type: text/plain; charset=utf-8');
    echo $message;
    exit;
}

function checkTarget(string $url): string
{
    $parts = parse_url($url);
    if (!$parts || !isset($parts['scheme'], $parts['host'])) {
        return '无效网址';
    }
    $scheme = strtolower($parts['scheme']);
    if ($scheme !== 'http' && $scheme !== 'https') {
        return '仅支持 http/https';
    }
    $host = $parts['host'];
    $ips = gethostbynamel($host);
    if ($ips === false || $ips === []) {
        $ips = [];
        foreach (dns_get_record($host, DNS_AAAA) ?: [] as $record) {
            if (isset($record['ipv6'])) {
                $ips[] = $record['ipv6'];
            }
        }
    }
    if ($ips === []) {
        return 'DNS 解析失败';
    }
    $flags = FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE;
    foreach ($ips as $ip) {
        if (filter_var($ip, FILTER_VALIDATE_IP, $flags) === false) {
            return '目标 IP 不属于公网地址';
        }
    }
    return '';
}

$url = trim($_GET['url'] ?? '');
if ($url === '') {
    fail(400, '缺少 url 参数');
}
$reason = checkTarget($url);
if ($reason !== '') {
    fail(400, $reason);
}

$body = '';
$truncated = false;

if (function_exists('curl_init')) {
    $ch = curl_init($url);
    if ($ch === false) {
        fail(500, 'cURL 初始化失败');
    }
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => false,
        CURLOPT_HEADER => false,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_MAXREDIRS => 5,
        CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_TIMEOUT => TIMEOUT,
        CURLOPT_USERAGENT => UA,
        CURLOPT_HTTPHEADER => ['Accept: text/html,application/xhtml+xml,*/*;q=0.8'],
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_WRITEFUNCTION => function ($ch, string $data) use (&$body, &$truncated): int {
            $room = MAX_BYTES - strlen($body);
            if ($room > 0) {
                $body .= $room >= strlen($data) ? $data : substr($data, 0, $room);
                if ($room < strlen($data)) {
                    $truncated = true;
                }
            } else {
                $truncated = true;
            }
            return strlen($data);
        },
        CURLOPT_HEADERFUNCTION => function ($ch, string $header): int {
            if (stripos($header, 'Location:') === 0) {
                $location = trim(substr($header, 9));
                if (preg_match('/^https?:\/\//i', $location) && checkTarget($location) !== '') {
                    return -1;
                }
            }
            return strlen($header);
        },
    ]);
    $ok = curl_exec($ch);
    $error = curl_error($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($ok === false) {
        fail(502, '抓取失败：' . $error);
    }
    if ($status >= 400) {
        fail(502, '目标返回 HTTP ' . $status);
    }
} else {
    $context = stream_context_create([
        'http' => [
            'header' => "User-Agent: " . UA . "\r\nAccept: text/html,application/xhtml+xml,*/*;q=0.8\r\n",
            'timeout' => TIMEOUT,
            'follow_location' => 1,
            'max_redirects' => 5,
        ],
        'ssl' => ['verify_peer' => true, 'verify_peer_name' => true],
    ]);
    $data = @file_get_contents($url, false, $context, 0, MAX_BYTES);
    if ($data === false) {
        fail(502, '抓取失败：allow_url_fopen 可能已关闭');
    }
    $body = $data;
    $truncated = strlen($data) >= MAX_BYTES;
}

if (trim($body) === '') {
    fail(502, '返回内容为空');
}

echo $body;

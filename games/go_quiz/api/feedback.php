<?php
// 题目赞/踩统计接口（SQLite）
// GET  feedback.php?ids=1,2,3   返回 {"ok":true,"votes":{"1":{"up":3,"down":1},...}}
// POST feedback.php  {id:题目ID, vote:"up"|"down"}  累加计数并返回最新数量
header('Content-Type: application/json; charset=utf-8');
@ini_set('display_errors', '0');

$storageDir = '/data/wwwstorage/go_quiz';
$logFile = $storageDir . '/error.log';

// 详细错误只写日志，不返回给前端
function write_err_log($tag, $detail) {
    global $logFile;
    $uid = function_exists('posix_geteuid') ? posix_geteuid() : -1;
    $line = date('Y-m-d H:i:s') . ' [uid=' . $uid . '] [' . $tag . '] ' . $detail;
    if (@file_put_contents($logFile, $line . PHP_EOL, FILE_APPEND | LOCK_EX) === false) {
        @error_log($line); // 日志文件不可写时回退到 PHP-FPM 错误日志
    }
}

function log_exception($tag, Exception $e) {
    write_err_log($tag, $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
}

if (!is_dir($storageDir)) {
    @mkdir($storageDir, 0775, true);
}
if (!is_dir($storageDir) || !is_writable($storageDir)) {
    write_err_log('storage_not_writable', 'dir=' . $storageDir
        . ' exists=' . (is_dir($storageDir) ? '1' : '0')
        . ' writable=' . (is_writable($storageDir) ? '1' : '0'));
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'storage_not_writable'], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $db = new PDO('sqlite:' . $storageDir . '/quiz_votes.sqlite');
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->exec('PRAGMA busy_timeout = 5000');
    $db->exec('CREATE TABLE IF NOT EXISTS votes (
        question_id INTEGER PRIMARY KEY,
        likes INTEGER NOT NULL DEFAULT 0,
        dislikes INTEGER NOT NULL DEFAULT 0
    )');
} catch (Exception $e) {
    log_exception('db_error', $e);
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'db_error'], JSON_UNESCAPED_UNICODE);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'] ?? '';

if ($method === 'GET') {
    $raw = $_GET['ids'] ?? '';
    $ids = array_values(array_filter(
        array_map('intval', explode(',', $raw)),
        function ($x) { return $x >= 1 && $x <= 2000; }
    ));
    if (!$ids) {
        echo json_encode(['ok' => true, 'votes' => []], JSON_UNESCAPED_UNICODE);
        exit;
    }
    try {
        $placeholders = implode(',', array_fill(0, count($ids), '?'));
        $stmt = $db->prepare("SELECT question_id, likes, dislikes FROM votes WHERE question_id IN ($placeholders)");
        $stmt->execute($ids);
        $votes = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $votes[(string)$row['question_id']] = [
                'up' => (int)$row['likes'],
                'down' => (int)$row['dislikes'],
            ];
        }
    } catch (Exception $e) {
        log_exception('db_error', $e);
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => 'db_error'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    echo json_encode(['ok' => true, 'votes' => $votes], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($method !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'method_not_allowed'], JSON_UNESCAPED_UNICODE);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);
if (!is_array($data)) {
    $data = $_POST;
}
$id = isset($data['id']) ? (int)$data['id'] : 0;
$vote = isset($data['vote']) ? (string)$data['vote'] : '';

if ($id < 1 || $id > 2000 || !in_array($vote, ['up', 'down'], true)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'invalid_params'], JSON_UNESCAPED_UNICODE);
    exit;
}

$likes = $vote === 'up' ? 1 : 0;
$dislikes = $vote === 'down' ? 1 : 0;

try {
    $db->beginTransaction();
} catch (Exception $e) {
    log_exception('db_error', $e);
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'db_error'], JSON_UNESCAPED_UNICODE);
    exit;
}
try {
    $db->prepare('INSERT OR IGNORE INTO votes (question_id, likes, dislikes) VALUES (?, 0, 0)')
        ->execute([$id]);
    $db->prepare('UPDATE votes SET likes = likes + ?, dislikes = dislikes + ? WHERE question_id = ?')
        ->execute([$likes, $dislikes, $id]);
    $db->commit();
} catch (Exception $e) {
    $db->rollBack();
    log_exception('write_failed', $e);
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'write_failed'], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $row = $db->query('SELECT likes, dislikes FROM votes WHERE question_id = ' . $id)->fetch(PDO::FETCH_ASSOC);
} catch (Exception $e) {
    log_exception('db_error', $e);
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'db_error'], JSON_UNESCAPED_UNICODE);
    exit;
}
echo json_encode([
    'ok' => true,
    'id' => $id,
    'up' => (int)$row['likes'],
    'down' => (int)$row['dislikes'],
], JSON_UNESCAPED_UNICODE);

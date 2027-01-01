<?php
// 题目赞/踩统计接口（SQLite）
// GET  feedback.php?ids=1,2,3   返回 {"ok":true,"votes":{"1":{"up":3,"down":1},...},"optionStats":{"1":{"0":5,...}}}
// POST feedback.php  {id:题目ID, vote:"up"|"down"}  累加计数并返回最新数量
// POST feedback.php  {action:"options", id:题目ID, selected:[0,2]}  累加选项选择次数并返回全部选项累计值
header('Content-Type: application/json; charset=utf-8');
@ini_set('display_errors', '0');

$storageDir = '/data/wwwstorage/go_quiz';
$logFile = $storageDir . '/error.log';

// 题目 ID 上限从题库文件读取，新增题目后接口自动跟随，无需手动同步
$questionsFile = __DIR__ . '/../assets/js/questions.js';
$maxQuestionId = 2000;
if (is_file($questionsFile)) {
    $src = @file_get_contents($questionsFile);
    if ($src !== false && preg_match_all('/"id"\s*:\s*(\d+)/', $src, $m)) {
        $maxQuestionId = max(array_map('intval', $m[1]));
    }
}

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
    $db->exec('CREATE TABLE IF NOT EXISTS option_stats (
        question_id INTEGER NOT NULL,
        option_index INTEGER NOT NULL,
        cnt INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (question_id, option_index)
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
        function ($x) use ($maxQuestionId) { return $x >= 1 && $x <= $maxQuestionId; }
    ));
    if (!$ids) {
        echo json_encode(['ok' => true, 'votes' => [], 'optionStats' => []], JSON_UNESCAPED_UNICODE);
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
        $stmt = $db->prepare("SELECT question_id, option_index, cnt FROM option_stats WHERE question_id IN ($placeholders) ORDER BY question_id, option_index");
        $stmt->execute($ids);
        $optionStats = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $qid = (string)$row['question_id'];
            if (!isset($optionStats[$qid])) $optionStats[$qid] = [];
            $optionStats[$qid][(string)$row['option_index']] = (int)$row['cnt'];
        }
    } catch (Exception $e) {
        log_exception('db_error', $e);
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => 'db_error'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    echo json_encode(['ok' => true, 'votes' => $votes, 'optionStats' => $optionStats], JSON_UNESCAPED_UNICODE);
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
$action = isset($data['action']) ? (string)$data['action'] : '';

// 选项选择次数累加：每次答题均上传，不做客户端/服务器去重
if ($action === 'options') {
    $selected = isset($data['selected']) && is_array($data['selected']) ? $data['selected'] : [];
    $selected = array_values(array_unique(array_filter(
        array_map('intval', $selected),
        function ($x) { return $x >= 0 && $x <= 9; }
    )));
    if ($id < 1 || $id > $maxQuestionId || !$selected) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'invalid_params'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    try {
        $db->beginTransaction();
    } catch (Exception $e) {
        log_exception('db_error', $e);
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => 'db_error'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    try {
        $ins = $db->prepare('INSERT OR IGNORE INTO option_stats (question_id, option_index, cnt) VALUES (?, ?, 0)');
        $upd = $db->prepare('UPDATE option_stats SET cnt = cnt + 1 WHERE question_id = ? AND option_index = ?');
        foreach ($selected as $idx) {
            $ins->execute([$id, $idx]);
            $upd->execute([$id, $idx]);
        }
        $db->commit();
    } catch (Exception $e) {
        $db->rollBack();
        log_exception('write_failed', $e);
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => 'write_failed'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    try {
        $rows = $db->prepare('SELECT option_index, cnt FROM option_stats WHERE question_id = ? ORDER BY option_index');
        $rows->execute([$id]);
        $options = array_fill(0, 4, 0);
        foreach ($rows->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $idx = (int)$row['option_index'];
            if ($idx >= count($options)) $options = array_pad($options, $idx + 1, 0);
            $options[$idx] = (int)$row['cnt'];
        }
    } catch (Exception $e) {
        log_exception('db_error', $e);
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => 'db_error'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    echo json_encode(['ok' => true, 'id' => $id, 'options' => $options], JSON_UNESCAPED_UNICODE);
    exit;
}

$vote = isset($data['vote']) ? (string)$data['vote'] : '';

if ($id < 1 || $id > $maxQuestionId || !in_array($vote, ['up', 'down'], true)) {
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

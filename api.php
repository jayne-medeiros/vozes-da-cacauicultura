<?php
ob_start();
ini_set('display_errors', 0);
error_reporting(E_ALL);

// Configuração de CORS e Cabeçalhos
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type");
header("Content-Type: application/json; charset=UTF-8");

// Carrega configurações (IGNORADO PELO GIT)
if (file_exists('config.php')) {
    include 'config.php';
} else {
    // Fallback apenas para evitar erro fatal, mas sem expor dados reais no código
    $arquivoDados = 'produtores.example.json';
    $senhaAdmin = ""; 
}

// Garante que o arquivo JSON existe
if (!file_exists($arquivoDados)) {
    file_put_contents($arquivoDados, json_encode([]));
}

$method = $_SERVER['REQUEST_METHOD'];
$acao = $_GET['acao'] ?? '';

// Função auxiliar de resposta
function responderJSON($dados, $codigo = 200) {
    ob_clean();
    http_response_code($codigo);
    echo json_encode($dados, JSON_UNESCAPED_UNICODE);
    exit;
}

// Função de Upload (Compatível com múltiplos arquivos)
function uploadVariasImagens($campo) {
    $diretorio = "uploads/";
    if (!is_dir($diretorio)) mkdir($diretorio, 0755, true);

    $arquivosSalvos = [];

    // Se for um único arquivo (não array), normaliza
    if (!is_array($campo['name'])) {
        $ext = strtolower(pathinfo($campo['name'], PATHINFO_EXTENSION));
        // Validação básica de extensão
        if(!in_array($ext, ['jpg', 'jpeg', 'png', 'webp'])) return [];
        
        $nomeFinal = uniqid() . "." . $ext;
        if(move_uploaded_file($campo['tmp_name'], $diretorio . $nomeFinal)) {
            $arquivosSalvos[] = $diretorio . $nomeFinal;
        }
        return $arquivosSalvos;
    }

    // Se for array de arquivos
    for ($i = 0; $i < count($campo['name']); $i++) {
        if ($campo['error'][$i] === 0) {
            $ext = strtolower(pathinfo($campo['name'][$i], PATHINFO_EXTENSION));
            if(!in_array($ext, ['jpg', 'jpeg', 'png', 'webp'])) continue;

            $nomeFinal = uniqid() . "_" . $i . "." . $ext;
            if(move_uploaded_file($campo['tmp_name'][$i], $diretorio . $nomeFinal)) {
                $arquivosSalvos[] = $diretorio . $nomeFinal;
            }
        }
    }

    return $arquivosSalvos;
}

/* ---------------------- LISTAR (GET) ---------------------- */
if ($method === "GET") {
    $dados = json_decode(file_get_contents($arquivoDados), true) ?? [];
    $modo = $_GET['modo'] ?? 'mapa';
    $filtrados = [];

    foreach ($dados as $p) {
        // Normalização de foto antiga para array fotos
        if (isset($p['foto']) && !isset($p['fotos'])) {
            $p['fotos'] = [$p['foto']];
        }
        
        $status = $p['status'] ?? 'aprovado';

        if ($modo === 'mapa' && $status === 'aprovado') {
            $filtrados[] = $p;
        } elseif ($modo === 'admin' && $status === 'pendente') {
            $filtrados[] = $p;
        }
    }

    responderJSON($filtrados);
}

// Lê input JSON (para login/aprovar/excluir) e POST normal (para forms)
$inputJSON = json_decode(file_get_contents("php://input"), true);
$inputPOST = $_POST;

/* ---------------------- LOGIN ---------------------- */
if ($method === 'POST' && $acao === 'login') {
    $senha = $inputJSON['senha'] ?? $inputPOST['senha'] ?? '';
    if ($senha === $senhaAdmin) {
        responderJSON(["status" => "sucesso", "token" => md5($senhaAdmin)]);
    }
    responderJSON(["status" => "erro", "mensagem" => "Senha incorreta"], 401);
}

/* ---------------------- APROVAR ---------------------- */
if ($method === 'POST' && $acao === 'aprovar') {
    $token = $inputJSON['token'] ?? '';
    if ($token !== md5($senhaAdmin)) responderJSON(["erro" => "Acesso negado"], 403);

    $id = $inputJSON['id'] ?? null;
    $dados = json_decode(file_get_contents($arquivoDados), true);

    $encontrado = false;
    foreach ($dados as &$p) {
        if ($p['id'] === $id) {
            $p['status'] = 'aprovado';
            $encontrado = true;
            break;
        }
    }

    if ($encontrado) {
        file_put_contents($arquivoDados, json_encode($dados));
        responderJSON(["status" => "sucesso"]);
    } else {
        responderJSON(["status" => "erro", "mensagem" => "ID não encontrado"]);
    }
}

/* ---------------------- EXCLUIR ---------------------- */
if ($method === 'POST' && $acao === 'excluir') {
    $token = $inputJSON['token'] ?? '';
    if ($token !== md5($senhaAdmin)) responderJSON(["erro" => "Acesso negado"], 403);

    $id = $inputJSON['id'];
    $dados = json_decode(file_get_contents($arquivoDados), true);

    $dados = array_filter($dados, fn($p) => $p['id'] !== $id);
    file_put_contents($arquivoDados, json_encode(array_values($dados)));

    responderJSON(["status" => "sucesso"]);
}

/* ---------------------- EDITAR / SALVAR / PUBLICO ---------------------- */
if ($method === 'POST' && ($acao === 'editar' || $acao === 'salvar' || $acao === 'publico')) {
    
    // Autenticação para Editar/Salvar (Público não precisa de token)
    if ($acao !== 'publico') {
        $token = $inputPOST['token'] ?? '';
        if ($token !== md5($senhaAdmin)) responderJSON(["erro" => "Acesso negado"], 403);
    }

    $dados = json_decode(file_get_contents($arquivoDados), true) ?? [];
    
    // Processamento de Imagens
    $novasFotos = [];
    if (!empty($_FILES['foto_arquivo']['name'])) {
        $novasFotos = uploadVariasImagens($_FILES['foto_arquivo']);
    } elseif (!empty($_FILES['fotos']['name'])) { // Fallback para compatibilidade
        $novasFotos = uploadVariasImagens($_FILES['fotos']);
    }

    // --- MODO EDIÇÃO ---
    if ($acao === 'editar') {
        $id = $inputPOST['id'];
        foreach ($dados as &$p) {
            if ($p['id'] === $id) {
                $p['nome']      = $inputPOST['nome'] ?? $p['nome'];
                $p['fazenda']   = $inputPOST['fazenda'] ?? $p['fazenda'];
                $p['local']     = $inputPOST['local'] ?? $p['local'];
                $p['regiao']    = $inputPOST['regiao'] ?? $p['regiao'];
                $p['lat']       = $inputPOST['lat'] ?? $p['lat'];
                $p['lng']       = $inputPOST['lng'] ?? $p['lng'];
                $p['instagram'] = $inputPOST['instagram'] ?? $p['instagram'];
                $p['email']     = $inputPOST['email'] ?? $p['email'];
                $p['whatsapp']  = $inputPOST['whatsapp'] ?? $p['whatsapp'];
                $p['historia']  = $inputPOST['historia'] ?? $p['historia'];
                
                // Se enviou novas fotos, ADICIONA ao array existente
                if (!empty($novasFotos)) {
                    if(!isset($p['fotos'])) $p['fotos'] = [];
                    $p['fotos'] = array_merge($p['fotos'], $novasFotos);
                }
                break;
            }
        }
    } 
    // --- MODO NOVO (Admin ou Público) ---
    else {
        $statusInicial = ($acao === 'salvar') ? 'aprovado' : 'pendente';
        
        $novo = [
            'id' => uniqid(),
            'nome' => $inputPOST['nome'] ?? '',
            'fazenda' => $inputPOST['fazenda'] ?? '',
            'local' => $inputPOST['local'] ?? '',
            'regiao' => $inputPOST['regiao'] ?? '',
            'lat' => $inputPOST['lat'] ?? 0,
            'lng' => $inputPOST['lng'] ?? 0,
            'instagram' => $inputPOST['instagram'] ?? '',
            'email' => $inputPOST['email'] ?? '',
            'whatsapp' => $inputPOST['whatsapp'] ?? '',
            'fotos' => $novasFotos, // Começa com as fotos enviadas
            'video' => $inputPOST['video'] ?? '',
            'historia' => $inputPOST['historia'] ?? '',
            'status' => $statusInicial
        ];
        $dados[] = $novo;
    }

    file_put_contents($arquivoDados, json_encode($dados));
    responderJSON(["status" => "sucesso"]);
}
?>
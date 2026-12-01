# Execute a partir do PowerShell: powershell -ExecutionPolicy Bypass -File scripts/entregar.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$raiz = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$desktop = [Environment]::GetFolderPath('DesktopDirectory')
if (!(Test-Path -LiteralPath $desktop -PathType Container)) {
    $desktop = Join-Path $raiz 'entrega'
    [void][IO.Directory]::CreateDirectory($desktop)
}
$nome = 'Matheus Nunes de Souza.zip'
$obrigatorios = 'documentacao.pdf','der.pdf','saep_db.sql','package-lock.json','package.json','README.md','.env.example','src/main.jsx','api/clinica.js','scripts/preparar.js'
foreach ($relativo in $obrigatorios) {
    if (!(Test-Path -LiteralPath (Join-Path $raiz $relativo) -PathType Leaf)) { throw "Arquivo ausente: $relativo" }
}
# A lista inclui somente os arquivos de configuração e as pastas de código entregáveis.
$topo = 'package.json','package-lock.json','README.md','.env.example','.gitignore','.vercelignore','index.html','saep_db.sql','vercel.json','vite.config.js','tailwind.config.js','postcss.config.js'
$pastas = 'api','server','src','scripts','test','tests','public','supabase'
$arquivos = @($topo | ForEach-Object { Get-Item -LiteralPath (Join-Path $raiz $_) })
foreach ($nomePasta in $pastas) {
    $pasta = Join-Path $raiz $nomePasta
    if (Test-Path -LiteralPath $pasta -PathType Container) {
        $arquivos += @(Get-ChildItem -LiteralPath $pasta -File -Recurse |
            Where-Object { $_.Extension -in '.js','.mjs','.jsx','.css','.ps1','.html','.png','.jpg','.webp','.svg','.sql','.toml' -and $_.FullName -notmatch '[\\/](node_modules|dist|\.git|\.privado|\.vercel|\.temp|\.branches|\.cache)[\\/]' })
    }
}
$destino = Join-Path $desktop $nome
$temporario = Join-Path $desktop ([Guid]::NewGuid().ToString()+'.zip')
$zip = [IO.Compression.ZipFile]::Open($temporario, [IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($item in 'documentacao.pdf','der.pdf','saep_db.sql') {
        [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $raiz $item), $item)
    }
    foreach ($arquivo in $arquivos) {
        $relativo = $arquivo.FullName.Substring($raiz.Length+1).Replace('\','/')
        [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $arquivo.FullName, "sistema/$relativo")
    }
} finally { $zip.Dispose() }
Move-Item -LiteralPath $temporario -Destination $destino -Force
Write-Output $destino


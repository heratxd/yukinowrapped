# Yukino Wrapped installer for Windows — https://github.com/heratxd/yukinowrapped
# Usage: irm https://raw.githubusercontent.com/heratxd/yukinowrapped/main/install.ps1 | iex
# Env: TARGET_DIR, DOMAIN (default wrapped.yukino.my), INSTALL_CADDY=1, CADDYFILE
$ErrorActionPreference = 'Stop'

$Domain = if ($env:DOMAIN) { $env:DOMAIN } else { 'wrapped.yukino.my' }
if ($env:TARGET_DIR) {
    $TargetDir = $env:TARGET_DIR
} elseif (Test-Path 'C:\inetpub\wwwroot') {
    $TargetDir = 'C:\inetpub\wwwroot\yukino-wrapped'
} else {
    $TargetDir = Join-Path $HOME 'yukino-wrapped'
}
$ZipUrl = if ($env:ZIP_URL) { $env:ZIP_URL } else { 'https://github.com/heratxd/yukinowrapped/archive/refs/heads/main.zip' }
$Caddyfile = if ($env:CADDYFILE) { $env:CADDYFILE } else { 'C:\caddy\Caddyfile' }

Write-Host "Installing Yukino Wrapped -> $TargetDir (domain: $Domain)"
$Tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("yukino-wrapped-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $Tmp -Force | Out-Null
try {
    $ZipPath = Join-Path $Tmp 'repo.zip'
    Invoke-WebRequest -Uri $ZipUrl -OutFile $ZipPath -UseBasicParsing
    $X = Join-Path $Tmp 'x'
    Expand-Archive -Path $ZipPath -DestinationPath $X -Force
    $Src = Get-ChildItem -Path $X -Directory | Select-Object -First 1
    if (-not $Src -or -not (Test-Path (Join-Path $Src.FullName 'index.html'))) {
        throw 'Unexpected archive layout'
    }

    $Manifest = Join-Path $Src.FullName 'deploy/install-files.txt'
    $Files = Get-Content -LiteralPath $Manifest
    if (-not $Files) { throw 'Missing install manifest' }
    foreach ($File in $Files) {
        if ($File -notmatch '^[A-Za-z0-9_./-]+$' -or $File.StartsWith('/') -or $File.Contains('..')) {
            throw 'Invalid asset path'
        }
        if (-not (Test-Path -LiteralPath (Join-Path $Src.FullName $File) -PathType Leaf)) {
            throw "Missing asset: $File"
        }
    }
    foreach ($File in $Files) {
        $Destination = Join-Path $TargetDir $File
        New-Item -ItemType Directory -Path (Split-Path -Parent $Destination) -Force | Out-Null
        Copy-Item -LiteralPath (Join-Path $Src.FullName $File) -Destination $Destination -Force
    }
    Write-Host "Front installed to $TargetDir"

    if ($env:INSTALL_CADDY -eq '1') {
        $added = $false
        if ((Test-Path $Caddyfile) -and -not (Select-String -Path $Caddyfile -Pattern "^$([regex]::Escape($Domain)) \{" -Quiet)) {
            $snippet = Get-Content (Join-Path $Src.FullName 'deploy\Caddyfile.wrapped.snippet') -Raw
            $snippet = $snippet -replace 'wrapped\.yukino\.my', $Domain
            $snippet = $snippet -replace [regex]::Escape('root * /var/www/yukino-wrapped'), "root * $TargetDir"
            Add-Content -Path $Caddyfile -Value $snippet
            Write-Host "Caddy block for $Domain appended to $Caddyfile"
            $added = $true
            $caddy = Get-Command caddy -ErrorAction SilentlyContinue
            if ($caddy) {
                & caddy validate --config $Caddyfile
                Write-Host 'Caddy validated. Reload Caddy manually to apply.'
            }
        }
        if (-not $added) {
            Write-Host "Caddy block not added (no $Caddyfile or domain already present)"
        }
    }
}
finally {
    Remove-Item -Path $Tmp -Recurse -Force -ErrorAction SilentlyContinue
}

Write-Host "`nDone. Serve $TargetDir at https://$Domain"
Write-Host 'Next step if you have not yet: add the block from deploy\Caddyfile.wrapped.snippet to your Caddyfile, or re-run with $env:INSTALL_CADDY=1 to append it automatically.'

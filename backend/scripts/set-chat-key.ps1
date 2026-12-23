# Turns on AI answers in the shop chat: asks for an Anthropic API key (hidden) and saves it in backend/.env.
#   & .\scripts\set-chat-key.ps1
$ErrorActionPreference = 'Stop'
$file = Join-Path $PSScriptRoot '..\.env'
if (-not (Test-Path $file)) { throw 'backend\.env was not found.' }
$secure = Read-Host 'Paste the new API key (it stays hidden), then press Enter' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr).Trim() } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
if ($key -like 'apikey_*') { Write-Host 'That is the key ID, not the key. Create a new key and copy the text that starts with sk-ant-.' -ForegroundColor Yellow; exit 1 }
if ($key -notmatch '^sk-ant-[A-Za-z0-9_\-]{20,}$') { Write-Host 'That does not look like a full API key. It starts with sk-ant- and is long, without dots.' -ForegroundColor Yellow; exit 1 }
$text = [IO.File]::ReadAllText($file)
$line = "ANTHROPIC_API_KEY=$key"
if ($text -match '(?m)^ANTHROPIC_API_KEY=.*$') { $text = [regex]::Replace($text, '(?m)^ANTHROPIC_API_KEY=[^\r\n]*', $line) }
else { $text = $text.TrimEnd() + "`r`n`r`n$line`r`n" }
[IO.File]::WriteAllText($file, $text, (New-Object Text.UTF8Encoding $false))
Write-Host 'Saved. Restart the API to turn on AI answers.' -ForegroundColor Green

# Copies ANTHROPIC_API_KEY from this computer's backend\.env to the live server and restarts the live API.
# Run it yourself:  & .\backend\scripts\set-live-chat-key.ps1      The key is never shown.
param([ValidateSet('prod', 'dev')][string]$Target = 'prod')
$ErrorActionPreference = 'Stop'
$envFile = Join-Path $PSScriptRoot '..\.env'
$line = Get-Content $envFile | Where-Object { $_ -match '^\s*ANTHROPIC_API_KEY\s*=' } | Select-Object -Last 1
$key = if ($line) { ($line -split '=', 2)[1].Trim().Trim('"').Trim("'") } else { '' }
if ($key -notmatch '^sk-ant-[A-Za-z0-9_-]{40,}$') { Write-Host 'No valid key found in backend\.env on this computer.' -ForegroundColor Red; exit 1 }

# The key goes through the encrypted connection's input, never on a command line.
$remote = 'read -r k; k=$(printf %s \"$k\" | tr -cd A-Za-z0-9_-); case $k in sk-ant-*) ;; *) echo The key did not arrive; exit 1;; esac; ' +
  'f=/opt/sss-shop/TARGET/backend/.env; umask 077; t=$(mktemp $f.XXXXXX) || exit 1; grep -v ^ANTHROPIC_API_KEY= $f > $t; [ -s $t ] || exit 1; ' +
  'printf ''\nANTHROPIC_API_KEY=%s\n'' $k >> $t; mv $t $f; echo Key saved on TARGET; bash -lc ''pm2 reload TARGET-api'' > /dev/null && echo TARGET-api restarted'
$remote = $remote.Replace('TARGET', $Target)
$key | ssh -i "$env:USERPROFILE\.ssh\sss_shop_github_deploy" -o IdentitiesOnly=yes deploy@189.72.149.180 $remote
if ($LASTEXITCODE -ne 0) { Write-Host 'That did not work. Nothing was changed unless it says "Key saved" above.' -ForegroundColor Red; exit 1 }
Write-Host 'Done.' -ForegroundColor Green

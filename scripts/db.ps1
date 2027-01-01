param(
  [ValidateSet('start', 'stop', 'status')]
  [string]$Action = 'start'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$data = Join-Path $root '.data\pgdata'
$log = Join-Path $root '.data\postgres.log'
$bin = 'C:\Program Files\PostgreSQL\17\bin'

if (-not (Test-Path $data)) {
  throw "Local cluster not found at $data. See README.md for the one-time initdb command."
}

switch ($Action) {
  'start' {
    & "$bin\pg_ctl.exe" -D $data status *> $null
    if ($LASTEXITCODE -eq 0) {
      Write-Host 'Postgres is already running on port 5433.'
      break
    }
    Start-Process -FilePath "$bin\pg_ctl.exe" -ArgumentList '-D', $data, '-l', $log, 'start' -WindowStyle Hidden
    Start-Sleep -Seconds 2
    & "$bin\psql.exe" -h 127.0.0.1 -p 5433 -U postgres -d gymdb -tAc "select 'Postgres ready on port 5433';"
  }
  'stop' {
    & "$bin\pg_ctl.exe" -D $data stop -m fast
  }
  'status' {
    & "$bin\pg_ctl.exe" -D $data status
  }
}

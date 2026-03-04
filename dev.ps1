# FutZone Minimalist Boot
$BackendDir = Join-Path $PSScriptRoot "backend"
$FrontendDir = $PSScriptRoot

# Kill any process using ports 8000, 8001, 8002 (Backend) or 5500 (Frontend)
Write-Host "Liberando puertos 8000-8002 y 5500..." -ForegroundColor Gray

# Forcefully kill anything listening on these ports
$ports = @(8000, 8001, 8002, 5500)
foreach ($port in $ports) {
    $proc = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue
    if ($proc) {
        $proc | ForEach-Object { 
            try { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue } catch {}
        }
    }
}
Start-Sleep -Seconds 2

# Start Backend (Hidden, logging to file)
Start-Process powershell -WindowStyle Hidden -ArgumentList "-Command", "cd '$BackendDir'; .\venv\Scripts\Activate.ps1; uvicorn app.main:app --port 8002 --host 0.0.0.0 --reload > server.log 2>&1"

# Detect Python Command
$pyCmd = "py"
if (!(Get-Command py -ErrorAction SilentlyContinue)) { $pyCmd = "python" }

# Start Frontend (Hidden)
Start-Process powershell -WindowStyle Hidden -ArgumentList "-Command", "cd '$FrontendDir'; $pyCmd -m http.server 5500 --bind 127.0.0.1"

# Speed up Invoke-WebRequest by suppressing progress bar
$ProgressPreference = 'SilentlyContinue'

function Check-Simple {
    param($Name, $Url)
    $attempts = 0
    # Faster checks: try every 1s for 15 seconds
    while ($attempts -lt 15) {
        try {
            $r = Invoke-WebRequest -Uri $Url -Method Get -TimeoutSec 1 -ErrorAction Stop -UseBasicParsing
            Write-Host "${Name}: Listo" -ForegroundColor Green
            return $true
        } catch {
            $attempts++
            Start-Sleep -Milliseconds 800
        }
    }
    Write-Host "${Name}: Error" -ForegroundColor Red
    return $false
}

Write-Host "Iniciando servicios..." -ForegroundColor Gray
$b = Check-Simple "Backend" "http://127.0.0.1:8002/"
$f = Check-Simple "Frontend" "http://127.0.0.1:5500"

if ($b -and $f) {
    Write-Host ""
    Write-Host ">>> TODO FUNCIONAL <<<" -ForegroundColor Cyan
    $url = "http://127.0.0.1:5500/index.html"
    $swagger = "http://127.0.0.1:8002/docs"
    Write-Host "Abriendo App:   $url" -ForegroundColor White -BackgroundColor DarkCyan
    Write-Host "Swagger API:    $swagger" -ForegroundColor White -BackgroundColor DarkBlue
    
    # Auto-open browser
    Start-Process $url
}






# FutZone Safe Shutdown Script - v2 Robust
# Este script cierra de forma segura los servicios de Backend y Frontend.

$ports = @(8002, 5500) # Puertos usados por FutZone

Write-Host "Cerrando servicios de FutZone..." -ForegroundColor Yellow

# Obtenemos todos los PIDs únicos que están escuchando en esos puertos
$pids = Get-NetTCPConnection -LocalPort $ports -ErrorAction SilentlyContinue | 
        Select-Object -ExpandProperty OwningProcess -Unique | 
        Where-Object { $_ -gt 0 } # Ignorar proceso ID 0 (Idle)

if ($pids) {
    foreach ($p in $pids) {
        try {
            $proc = Get-Process -Id $p -ErrorAction SilentlyContinue
            if ($proc) {
                Write-Host "Deteniendo $($proc.ProcessName) (PID: $p)..." -ForegroundColor Gray
                Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
            }
        } catch {
            # El proceso ya no existe o no tenemos permiso, ignorar
        }
    }
    Write-Host ">>> SERVICIOS CERRADOS CORRECTAMENTE <<<" -ForegroundColor Green
} else {
    Write-Host ">>> TODOS LOS SERVICIOS YA ESTABAN CERRADOS <<<" -ForegroundColor Cyan
}

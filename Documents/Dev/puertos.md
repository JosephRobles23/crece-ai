# Gestionar puertos — Backend y Frontend

## Ver procesos en un puerto

### Backend (puerto 9090)

```powershell
netstat -ano | findstr :9090
```

### Frontend (puerto 3000)

```powershell
netstat -ano | findstr :3000
```

## Matar procesos por PID

Reemplazar `<PID>` con el numero de la ultima columna de `netstat`.

```powershell
taskkill /PID <PID> /F
```

## Matar directamente por puerto

### Backend (puerto 9090)

```powershell
(netstat -ano | findstr :9090) -replace '\s+', ' ' | ForEach-Object { Stop-Process -Id $_.Trim().Split(' ')[-1] -Force }
```

### Frontend (puerto 3000)

```powershell
(netstat -ano | findstr :3000) -replace '\s+', ' ' | ForEach-Object { Stop-Process -Id $_.Trim().Split(' ')[-1] -Force }
```

## Activar venv del backend

```powershell
cd apps/api
.venv\Scripts\Activate.ps1
```

Si da error de permisos de ejecución:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

Para desactivar el venv:

```powershell
deactivate
```

## Logs del backend (observabilidad)

Los logs se escriben en `apps/api/krece.log`. Para verlos en tiempo real, abrir una terminal **separada**:

### PowerShell

```powershell
# Desde la raíz del monorepo:
Get-Content apps/api/krece.log -Tail 50 -Wait

# O desde apps/api:
Get-Content krece.log -Tail 50 -Wait
```

### Git Bash

```bash
# Desde la raíz del monorepo:
tail -f apps/api/krece.log

# O desde apps/api:
tail -f krece.log
```

### Browser

```
http://localhost:9090/api/debug/logs?lines=100
```

Para limpiar el archivo de logs:

```powershell
# PowerShell (desde apps/api)
Clear-Content krece.log
```

```bash
# Git Bash (desde apps/api)
> krece.log
```

## Levantar manualmente

### Backend

```powershell
cd apps/api
.venv\Scripts\Activate.ps1
$env:PYTHONDONTWRITEBYTECODE = "1"
uvicorn app.main:app --reload --port 9090
```

> `PYTHONDONTWRITEBYTECODE=1` evita que Python cree archivos `.pyc`.
> Sin esto, uvicorn `--reload` en Windows puede servir código viejo del cache.

### Frontend

```powershell
cd apps/web
npm run dev
```

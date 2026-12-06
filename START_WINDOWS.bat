@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo [ERROR] Node.js not found. Install Node.js 22.13+ first.
 pause
 exit /b 1
)
if not exist server\.env copy server\.env.example server\.env >nul
if not exist client\.env copy client\.env.example client\.env >nul
if not exist node_modules\.package-lock.json (
 echo Installing dependencies (internet required)...
 call npm install
 if errorlevel 1 (
  echo [ERROR] npm install failed. Check internet and Node.js version.
  pause
  exit /b 1
 )
)
echo.
echo BizFlow Frontend: http://localhost:5173
echo BizFlow Swagger:  http://localhost:5050/swagger
echo.
call npm run dev
pause

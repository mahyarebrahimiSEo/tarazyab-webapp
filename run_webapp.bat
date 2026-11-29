@echo off
title TarazYab Web Application Launcher
cd /d "%~dp0"

echo ========================================================================
echo   TarazYab Web Application - Full-Stack Localhost Launcher
echo   Backend API : http://127.0.0.1:4000 (Hidden behind Next.js BFF)
echo   Frontend UI : http://localhost:3000
echo ========================================================================
echo.

if not exist "backend\node_modules" (
    echo [1/4] Installing Backend dependencies...
    pushd backend
    call npm install
    popd
)

if not exist "frontend\node_modules" (
    echo [2/4] Installing Frontend dependencies...
    pushd frontend
    call npm install --legacy-peer-deps
    popd
)

if not exist "backend\prisma\dev.db" (
    echo [3/4] Initializing SQLite database and seeding demo accounts...
    pushd backend
    call npx prisma db push --accept-data-loss
    call npx prisma generate
    call npm run prisma:seed
    popd
)

echo [4/4] Starting TarazYab Backend Server on 127.0.0.1:4000 ...
start "TarazYab Backend API (Port 4000)" cmd /k "cd /d "%~dp0backend" && npm run dev"

echo.
echo ------------------------------------------------------------------------
echo   DEMO ACCOUNTS (Login at http://localhost:3000/login)
echo ------------------------------------------------------------------------
echo   1. Super Admin (DevOps)  : 09120000000  (or superadmin)       / Admin@1405
echo   2. Director (Hybrid)     : 09121111111  (or director.andisheh)/ Director@1405
echo   3. Academic Consultant   : 09122222222  (or dr.naderi)        / Consultant@1405
echo   4. Active Student        : 09123333333  (or arman.rezaei)     / Student@1405
echo   5. New Student (Survey)  : 09124444444  (or niloufar.karimi)  / NewStudent@1405
echo ------------------------------------------------------------------------
echo.

echo Waiting 4 seconds for Backend to warm up...
timeout /t 4 /nobreak >nul

echo Opening http://localhost:3000 in your browser...
start "" http://localhost:3000

echo Starting TarazYab Frontend (Next.js 15 on Port 3000)...
echo Press Ctrl+C here to stop the Frontend. Close the Backend window to stop API.
echo.

cd /d "%~dp0frontend"
if exist ".next" rmdir /s /q ".next"
call npm run dev

if %ERRORLEVEL% neq 0 (
    echo.
    echo Frontend server exited with an error.
    pause
)

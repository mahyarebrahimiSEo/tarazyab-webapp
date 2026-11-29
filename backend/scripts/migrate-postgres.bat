@echo off
REM ========================================================
REM TarazYab Windows Local Migration Script to PostgreSQL
REM ========================================================

set SCHEMA_FILE=prisma\schema.prisma
set BACKUP_FILE=prisma\schema.prisma.bak

echo [*] Backing up schema.prisma...
if not exist "%BACKUP_FILE%" (
    copy "%SCHEMA_FILE%" "%BACKUP_FILE%" >nul
)

echo [*] Switching provider to postgresql in schema.prisma...
powershell -Command "(Get-Content '%SCHEMA_FILE%') -replace 'provider\s*=\s*\"sqlite\"', 'provider = \"postgresql\"' | Set-Content '%SCHEMA_FILE%'"

echo [*] Generating Prisma Client...
call npx prisma generate

echo [*] Pushing schema to PostgreSQL...
call npx prisma db push

echo [+] PostgreSQL Schema Sync Complete.

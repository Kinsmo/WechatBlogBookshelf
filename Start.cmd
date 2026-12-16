@echo off
cd /d "%~dp0"
set "bookshelfUrl=http://127.0.0.1:8788"
curl.exe --noproxy "*" --fail --silent --max-time 3 "%bookshelfUrl%/" | findstr /L /C:"ArticleListDialog" >nul
if not errorlevel 1 (
    start "" "%bookshelfUrl%/"
    exit /b 0
)
where node >nul 2>&1
if errorlevel 1 (
    echo Node.js 20.18.1 or later is required.
    pause
    exit /b 1
)
if not exist "node_modules\cheerio\package.json" (
    call npm.cmd ci --no-audit --no-fund
    if errorlevel 1 (
        pause
        exit /b 1
    )
)
node Server.mjs
pause


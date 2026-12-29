@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 goto :NO_NODE

where npm >nul 2>&1
if errorlevel 1 goto :NO_NPM

set "NEED_INSTALL=0"
if not exist "node_modules" set "NEED_INSTALL=1"

if not exist ".git" goto :CHECK_INSTALL
where git >nul 2>&1
if errorlevel 1 goto :CHECK_INSTALL

set "OLD_HEAD="
for /f "delims=" %%H in ('git rev-parse HEAD 2^>nul') do set "OLD_HEAD=%%H"
echo [1/3] 最新版を確認中: git pull...
git pull --ff-only
if errorlevel 1 goto :PULL_SKIPPED

set "NEW_HEAD="
for /f "delims=" %%H in ('git rev-parse HEAD 2^>nul') do set "NEW_HEAD=%%H"
if not defined OLD_HEAD goto :CHECK_INSTALL
if not defined NEW_HEAD goto :CHECK_INSTALL
if "%OLD_HEAD%"=="%NEW_HEAD%" goto :CHECK_INSTALL

git diff --name-only "%OLD_HEAD%" "%NEW_HEAD%" | findstr /i "package-lock.json package.json" >nul
if not errorlevel 1 set "NEED_INSTALL=1"
goto :CHECK_INSTALL

:PULL_SKIPPED
echo 自動更新をスキップしました。現在のバージョンで起動します。

:CHECK_INSTALL
if "%NEED_INSTALL%"=="0" goto :START_SERVER
echo.
echo [2/3] 依存パッケージをインストール中: npm install...
call npm install
if errorlevel 1 goto :INSTALL_FAILED

:START_SERVER
echo.
echo [3/3] サーバーを起動します - ひとりの木こりと無限迷宮
echo 同じ Wi-Fi のスマホのブラウザで、下に表示される Network URL を開いてください。
echo 終了するにはこのウィンドウを閉じるか、Ctrl + C を押してください。
echo.
call npm run dev
echo.
pause
exit /b 0

:NO_NODE
echo [エラー] Node.js が見つかりません。
echo https://nodejs.org/ から LTS 版をインストールしてから再度実行してください。
echo.
pause
exit /b 1

:NO_NPM
echo [エラー] npm が見つかりません。
echo https://nodejs.org/ から LTS 版を再インストールしてください。
echo.
pause
exit /b 1

:INSTALL_FAILED
echo [エラー] npm install に失敗しました。
echo.
pause
exit /b 1

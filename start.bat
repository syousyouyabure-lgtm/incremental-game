@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 (
    echo [エラー] Node.js が見つかりません。
    echo https://nodejs.org/ から LTS 版をインストールしてから再度実行してください。
    echo.
    pause
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [エラー] npm が見つかりません。
    echo https://nodejs.org/ から LTS 版を再インストールしてください。
    echo.
    pause
    exit /b 1
)

set "NEED_INSTALL=0"
if not exist "node_modules" (
    set "NEED_INSTALL=1"
)

if exist ".git" (
    where git >nul 2>&1
    if not errorlevel 1 (
        set "OLD_HEAD="
        for /f "delims=" %%H in ('git rev-parse HEAD 2^>nul') do set "OLD_HEAD=%%H"
        echo [1/3] 最新版を確認中 (git pull)...
        git pull --ff-only
        if errorlevel 1 (
            echo ※ 自動更新をスキップしました（オフラインまたはローカル変更あり）。現在のバージョンで起動します。
        ) else (
            set "NEW_HEAD="
            for /f "delims=" %%H in ('git rev-parse HEAD 2^>nul') do set "NEW_HEAD=%%H"
            if defined OLD_HEAD if defined NEW_HEAD if not "!OLD_HEAD!"=="!NEW_HEAD!" (
                git diff --name-only "!OLD_HEAD!" "!NEW_HEAD!" | findstr /i "package-lock.json package.json" >nul
                if not errorlevel 1 (
                    set "NEED_INSTALL=1"
                )
            )
        )
    )
)

if "!NEED_INSTALL!"=="1" (
    echo.
    echo [2/3] 依存パッケージをインストール中 (npm install)...
    call npm install
    if errorlevel 1 (
        echo [エラー] npm install に失敗しました。
        echo.
        pause
        exit /b 1
    )
)

echo.
echo [3/3] サーバーを起動します（ひとりの木こりと無限迷宮）
echo 同じ Wi-Fi のスマホのブラウザで、下に表示される「Network: http://192.168.x.x:5173/」を開いてください。
echo 終了するにはこのウィンドウを閉じるか、Ctrl + C を押してください。
echo.

call npm run dev
echo.
pause

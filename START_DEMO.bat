@echo off
rem Double-click to practise the demo locally: starts the chain, deploys, opens the website.
title Product Tracking - starting demo
rem Runs from the backend folder; the website is in ..\frontend.
cd /d "%~dp0backend"

if not exist "node_modules" (
  echo Missing backend\node_modules. Run "npm install" inside the backend folder once.
  pause & exit /b 1
)
if not exist "..\frontend\node_modules" (
  echo Missing frontend\node_modules. Run "npm install" inside the frontend folder once.
  pause & exit /b 1
)

rem 1. Local blockchain (Hardhat node). Reused if it is already running.
call :listening 8545
if errorlevel 1 (
  echo [1/3] Starting the local blockchain...
  start "Local blockchain - close to stop" /min cmd /k "npx hardhat node"
) else (
  echo [1/3] Local blockchain already running - reusing it.
)
call :waitfor http://127.0.0.1:8545 "local blockchain" || goto failed

rem 2. Contracts. deploy-local.js reuses an existing deployment, so products survive.
echo [2/3] Deploying the contracts...
call npx hardhat run scripts/deploy-local.js --network localhost || goto failed

rem 3. Website (Vite dev server). Reused if it is already running.
call :listening 5173
if errorlevel 1 (
  echo [3/3] Starting the website...
  start "Website - close to stop" /min cmd /k "cd ..\frontend && npm run dev"
) else (
  echo [3/3] Website already running - reusing it.
)
call :waitfor http://localhost:5173 "website" || goto failed

start "" http://localhost:5173
echo.
echo Demo is running at http://localhost:5173
echo Real demo: MetaMask on Sepolia, Account 1 = seller. Practice: "Local test wallet".
echo To stop everything, double-click STOP_DEMO.bat.
echo This window closes in 15 seconds.
ping -n 16 127.0.0.1 >nul
exit /b 0

:failed
echo.
echo Something failed. Read the text above to see which step failed.
pause
exit /b 1

rem ---- helpers ----
:listening
netstat -ano | findstr /r /c:":%1 .*LISTENING" >nul
exit /b %errorlevel%

:waitfor
rem Poll the URL once a second for up to 60 seconds.
set /a tries=0
:waitloop
curl.exe -s -o nul -X POST -H "Content-Type: application/json" --data "{\"jsonrpc\":\"2.0\",\"method\":\"eth_chainId\",\"params\":[],\"id\":1}" %1 && exit /b 0
set /a tries+=1
if %tries% geq 60 (
  echo The %~2 did not start within 60 seconds.
  exit /b 1
)
ping -n 2 127.0.0.1 >nul
goto waitloop

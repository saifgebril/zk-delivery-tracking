@echo off
rem Double-click to stop the local demo: closes the blockchain (port 8545) and website (port 5173).
title Product Tracking - stopping demo
for %%p in (8545 5173) do (
  for /f "tokens=5" %%i in ('netstat -ano ^| findstr /r /c:":%%p .*LISTENING"') do (
    taskkill /PID %%i /T /F >nul 2>&1 && echo Stopped the process on port %%p.
  )
)
echo Done. The next START_DEMO.bat begins with a fresh, empty blockchain.
ping -n 6 127.0.0.1 >nul

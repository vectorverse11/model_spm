@echo off
rem VMTM - double-click to start. Sets up on the first run, starts the server and opens VMTM
rem in your web browser. Keep this window open while you use VMTM; close it to stop.
setlocal
cd /d "%~dp0"
title VMTM server

where python >nul 2>nul
if errorlevel 1 (
  echo Python is not installed or not on PATH. Install it from python.org and tick "Add python.exe to PATH".
  goto fail
)

if not exist ".venv\Scripts\python.exe" (
  echo [1/3] First run: creating the Python environment ...
  python -m venv .venv
  if errorlevel 1 goto fail
)
".venv\Scripts\python.exe" -c "import fastapi, uvicorn, sqlalchemy, jwt, bcrypt, matplotlib, reportlab" >nul 2>nul
if errorlevel 1 (
  echo [2/3] Installing the Python packages - a few minutes, first run only ...
  ".venv\Scripts\python.exe" -m pip install -r server\requirements.txt
  if errorlevel 1 goto fail
)

where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install the LTS version from nodejs.org, then run this file again.
  goto fail
)
pushd desktop
if not exist "node_modules\vite" (
  echo [3/3] Installing the screen packages - first run only ...
  rem --ignore-scripts: the browser version does not need the Electron download
  call npm.cmd install --ignore-scripts --no-audit --no-fund
  if errorlevel 1 ( popd & goto fail )
)
echo Building the VMTM screens ...
call npm.cmd run build --silent >nul
if errorlevel 1 (
  popd
  echo Building the screens failed. Run "npm.cmd run build" in the desktop folder to see why.
  goto fail
)
popd

netstat -ano | findstr /r /c:":8000 .*LISTENING" >nul
if not errorlevel 1 (
  echo.
  echo Port 8000 is already in use - probably a VMTM server from an older folder is still running.
  echo Close that window, or let this file stop it.
  for /f "tokens=5" %%p in ('netstat -ano ^| findstr /r /c:":8000 .*LISTENING"') do (
    tasklist /fi "PID eq %%p" | findstr /i "python" >nul
    if not errorlevel 1 (
      choice /m "Stop the old VMTM server (process %%p)"
      if errorlevel 2 goto fail
      taskkill /pid %%p /f >nul
      timeout /t 2 /nobreak >nul
    ) else (
      echo Process %%p on port 8000 is not Python, so it is left running. Close that program first.
      goto fail
    )
  )
)

set DEV_MAIL_ECHO=1
echo.
echo VMTM is starting. It opens in your browser at http://localhost:8000
echo Keep this window open while you use VMTM. Close it to stop VMTM.
echo.
start "" /b cmd /c "timeout /t 5 /nobreak >nul & start "" http://localhost:8000"
cd server
"..\.venv\Scripts\python.exe" -m uvicorn vmtm.main:app --host 127.0.0.1 --port 8000
goto end

:fail
echo.
echo VMTM did not start. Read the message above, or send it to support.
pause
:end

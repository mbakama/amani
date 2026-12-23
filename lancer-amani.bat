@echo off
setlocal
cd /d "%~dp0"

echo === 1/3 Git pull ===
git pull --ff-only
if errorlevel 1 (
  echo.
  echo ECHEC du pull : rien n'a ete lance. Copie le message ci-dessus.
  pause
  exit /b 1
)

echo === 2/3 Dependances ===
pushd backend
call npm install
if errorlevel 1 goto :npmfail
popd
pushd frontend
call npm install
if errorlevel 1 goto :npmfail
popd

echo === 3/3 Lancement ===
start "Amani backend" /d "%~dp0backend" cmd /k npm run start:dev
start "Amani frontend" /d "%~dp0frontend" cmd /k npm run dev
echo Backend  : http://localhost:3001
echo Frontend : http://localhost:3000
pause
exit /b 0

:npmfail
echo.
echo ECHEC de npm install : rien n'a ete lance. Copie le message ci-dessus.
pause
exit /b 1

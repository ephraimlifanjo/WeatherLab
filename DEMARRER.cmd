@echo off
setlocal
cd /d "%~dp0"
docker compose version || goto :err
if not exist .env (
  docker run --rm -i node:22-bookworm-slim node - <scripts\keys.js >.env.tmp || goto :err
  move /y .env.tmp .env >nul || goto :err
)
set "days=1"
if "%~1"=="90" set "days=90"
set "dc=docker compose -f docker-compose.p05.yml"
%dc% build app || goto :err
%dc% up -d --no-build --wait app || goto :err
%dc% exec -T app npm test || goto :err
%dc% exec -T app npm run load:demo -- --days=%days% || goto :err
%dc% exec -T app npm run benchmark || goto :err
%dc% exec -T app npm run check:api || goto :err
%dc% --profile simulate up -d --no-deps simulator || goto :err
start "" "http://localhost:3000/"
exit /b 0
:err
echo Demarrage interrompu. Verifiez Docker Desktop, la memoire et les journaux.
pause
exit /b 1

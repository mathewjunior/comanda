@echo off
chcp 65001 >nul
title Servidor Comanda
cd /d "%~dp0servidor"
where node >nul 2>nul
if errorlevel 1 (
  echo Falta Node.js. Instala la version LTS desde https://nodejs.org y vuelve a abrir este archivo.
  pause
  exit /b 1
)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"
if errorlevel 1 (
  echo Tu version de Node.js es antigua. Se necesita 22.13 o superior: https://nodejs.org
  pause
  exit /b 1
)
if not exist node_modules call npm install --no-fund --no-audit
if errorlevel 1 (
  echo No se pudieron instalar las dependencias. Revisa tu conexion a internet.
  pause
  exit /b 1
)
echo Deja esta ventana abierta mientras uses Comanda.
call npm run demo
pause

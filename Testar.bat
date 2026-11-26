@echo off
chcp 65001 >nul
title Mãos no Ar - testes automáticos
cd /d "%~dp0"
set "PY=%USERPROFILE%\.maos-venv\Scripts\python.exe"
if not exist "%PY%" (
  echo Ambiente Python não encontrado. Abra primeiro o "Abrir Maos no Ar.bat".
  pause
  exit /b 1
)
echo Rodando os testes automáticos...
echo.
"%PY%" -m unittest discover -s testes -v
echo.
if errorlevel 1 (echo ALGUM TESTE FALHOU — veja acima.) else (echo Tudo certo: todos os testes passaram.)
pause

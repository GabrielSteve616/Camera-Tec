@echo off
title Maos no Ar - testes automaticos
cd /d "%~dp0"
set "PY=%USERPROFILE%\.maos-venv\Scripts\python.exe"
if exist "%PY%" goto testar
echo Ambiente Python nao encontrado. Abra primeiro o "Abrir Maos no Ar.bat".
pause
exit /b 1
:testar
echo Rodando os testes automaticos...
echo.
"%PY%" -m unittest discover -s testes -v
if errorlevel 1 (echo ALGUM TESTE FALHOU - veja acima.) else (echo Tudo certo: todos os testes passaram.)
pause

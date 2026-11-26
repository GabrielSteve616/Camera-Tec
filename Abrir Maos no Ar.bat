@echo off
chcp 65001 >nul
title Mãos no Ar
rem Abre o Mãos no Ar: inicia o servidor local e a página no navegador.
rem Na primeira vez cria o ambiente Python e instala as dependências (precisa de internet).
cd /d "%~dp0controle_pc"
set "VENV=%USERPROFILE%\.maos-venv"
if not exist "%VENV%\Scripts\python.exe" (
  echo Primeira vez: preparando o Mãos no Ar ^(alguns minutos^)...
  where python >nul 2>nul || (echo. & echo Python não encontrado. Instale o Python 3.12 em python.org e marque "Add to PATH". & pause & exit /b 1)
  python -m venv "%VENV%" || (echo Não deu para criar o ambiente Python. & pause & exit /b 1)
  "%VENV%\Scripts\python" -m pip install --upgrade pip >nul
  "%VENV%\Scripts\python" -m pip install -r requirements.txt || (echo. & echo A instalação falhou ^(sem internet?^). Tente de novo. & pause & exit /b 1)
)
echo Mãos no Ar iniciando... ^(feche esta janela para encerrar^)
"%VENV%\Scripts\python" servidor.py
if errorlevel 1 (echo. & echo O servidor parou com erro. Detalhes em logs\maos.log)
pause

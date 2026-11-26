@echo off
title Maos no Ar
rem Abre o Maos no Ar: inicia o servidor local e a pagina no navegador.
rem Na primeira vez cria o ambiente Python e instala as dependencias (precisa de internet).
cd /d "%~dp0controle_pc"
set "VENV=%USERPROFILE%\.maos-venv"
if exist "%VENV%\Scripts\python.exe" goto iniciar
echo Primeira vez: preparando o Maos no Ar (alguns minutos)...
where python >nul 2>nul
if errorlevel 1 goto sem_python
python -m venv "%VENV%"
if errorlevel 1 goto erro_venv
"%VENV%\Scripts\python.exe" -m pip install --upgrade pip >nul
"%VENV%\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto erro_pip
:iniciar
echo Maos no Ar iniciando... (feche esta janela para encerrar)
"%VENV%\Scripts\python.exe" servidor.py %*
if errorlevel 1 echo O servidor parou com erro. Detalhes em logs\maos.log
pause
exit /b 0
:sem_python
echo.
echo Python nao encontrado. Instale o Python 3.12 em python.org e marque "Add to PATH".
pause
exit /b 1
:erro_venv
echo Nao deu para criar o ambiente Python.
pause
exit /b 1
:erro_pip
echo.
echo A instalacao falhou (sem internet?). Tente de novo.
pause
exit /b 1

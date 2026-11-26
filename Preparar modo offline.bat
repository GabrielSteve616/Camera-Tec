@echo off
chcp 65001 >nul
title Mãos no Ar - preparar modo offline
rem Baixa (uma vez, ~70 MB) as bibliotecas e modelos para a pasta vendor/.
rem Depois disso o Mãos no Ar abre e funciona sem internet.
cd /d "%~dp0controle_pc"
set "PY=%USERPROFILE%\.maos-venv\Scripts\python.exe"
if not exist "%PY%" (
  echo Abra primeiro o "Abrir Maos no Ar.bat" uma vez ^(ele prepara o Python^).
  pause
  exit /b 1
)
"%PY%" baixar_offline.py %*
pause

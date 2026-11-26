@echo off
cd /d "%~dp0"
rem Ambiente fica num caminho curto (o Windows limita caminhos longos)
set "VENV=%USERPROFILE%\.maos-venv"
if not exist "%VENV%\Scripts\python.exe" (
  echo Criando ambiente Python...
  python -m venv "%VENV%" || (echo Instale o Python 3.12 em python.org e marque "Add to PATH". & pause & exit /b)
  "%VENV%\Scripts\python" -m pip install -r requirements.txt
)
"%VENV%\Scripts\python" controle_mao.py
pause

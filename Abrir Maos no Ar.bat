@echo off
rem Abre o "Maos no Ar" com as 3 abas (Objeto 3D, Paineis e Computador)
cd /d "%~dp0controle_pc"
set "VENV=%USERPROFILE%\.maos-venv"
if not exist "%VENV%\Scripts\python.exe" (
  echo Criando ambiente Python...
  python -m venv "%VENV%" || (echo Instale o Python 3.12 em python.org e marque "Add to PATH". & pause & exit /b)
  "%VENV%\Scripts\python" -m pip install -r requirements.txt
)
"%VENV%\Scripts\python" servidor.py
pause

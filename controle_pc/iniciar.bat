@echo off
cd /d "%~dp0"
rem Ambiente fica num caminho curto (o Windows limita caminhos longos)
set "VENV=%USERPROFILE%\.maos-venv"
if exist "%VENV%\Scripts\python.exe" goto iniciar
echo Criando ambiente Python...
python -m venv "%VENV%"
if errorlevel 1 goto sem_python
"%VENV%\Scripts\python.exe" -m pip install -r requirements.txt
:iniciar
"%VENV%\Scripts\python.exe" controle_mao.py
pause
exit /b 0
:sem_python
echo Instale o Python 3.12 em python.org e marque "Add to PATH".
pause
exit /b 1

@echo off
title Maos no Ar - instalar como aplicativo
rem Cria atalhos na area de trabalho e no menu Iniciar que abrem o Maos no Ar sem a janela preta
rem (fica um icone perto do relogio: clique com o botao direito para sair).
rem Para tirar os atalhos: rode este arquivo com --remover
cd /d "%~dp0controle_pc"
set "PY=%USERPROFILE%\.maos-venv\Scripts\python.exe"
if exist "%PY%" goto instalar
echo Abra primeiro o "Abrir Maos no Ar.bat" uma vez (ele prepara o Python).
pause
exit /b 1
:instalar
"%PY%" -m pip install -q -r requirements.txt
"%PY%" atalhos.py %*
pause

@echo off
chcp 65001 >nul
setlocal
set "PY=%DSH_PYTHON%"
if not exist "%PY%" set "PY=C:\Users\35238\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"
if not exist "%PY%" set "PY=python"
set "NODE=%DSH_NODE%"
if not exist "%NODE%" set "NODE=C:\Users\35238\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%NODE%" set "NODE=node"
set "DSH_NODE=%NODE%"
"%PY%" "%~dp0run.py" %*
exit /b %ERRORLEVEL%

@echo off
rem Double-click to open the web demo. Needs only Python, no installed packages.
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" backend\scripts\serve_web.py
) else (
  python backend\scripts\serve_web.py
)
if errorlevel 1 pause

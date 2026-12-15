@echo off
cd /d "%~dp0"
python tools\serve_demo.py --open
if errorlevel 1 pause

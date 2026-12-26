@echo off
rem Starts the card reader (ml, port 8001) and the API (port 5000), each in its own window.
start "ml" /d "%~dp0ml" cmd /k "python -m pip install -r requirements.txt && python -m uvicorn service:app --port 8001"
start "api" /d "%~dp0api" cmd /k "dotnet run --urls http://localhost:5000"

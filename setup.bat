@echo off
echo AutoBotZ PM - Windows Setup
echo ===========================
echo.
echo This will set up your Windows development environment.
echo.
pause
echo.
echo Running Windows setup script...
powershell -ExecutionPolicy Bypass -File scripts/windows-dev-setup-simple.ps1
echo.
echo Setup complete! You can now run dev.bat to start development.
pause
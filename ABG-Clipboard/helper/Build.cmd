@echo off
setlocal
cd /d "%~dp0"
set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%CSC%" (
 echo .NET Framework 4.x compiler is required.
 exit /b 1
)
"%CSC%" /nologo /target:winexe /win32icon:ABG.ico /optimize+ /out:ABGClipboard.exe /r:System.dll /r:System.Core.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:System.Web.Extensions.dll /r:System.Security.dll ABGClipboard.cs
if errorlevel 1 exit /b 1
echo Built ABGClipboard.exe. Run it manually.

@echo off
setlocal
cd /d "%~dp0"
title Sehat Saathi first-time setup and launcher

echo.
echo  Sehat Saathi - local research prototype
echo  First launch installs Python packages and downloads model checkpoints.
echo  This can take several minutes and needs an internet connection.
echo.

if not exist ".venv\Scripts\python.exe" (
  where py >nul 2>nul
  if not errorlevel 1 (
    py -3.11 -m venv .venv
  ) else (
    where python >nul 2>nul
    if errorlevel 1 goto no_python
    python -m venv .venv
  )
  if errorlevel 1 goto setup_error
)

echo [1/3] Installing required packages...
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto setup_error

if not exist "checkpoints\resnet50_pneumonia_full\best_resnet50_pneumonia_full_trained.pth" goto get_models
if not exist "checkpoints\resnet50_tb_full\best_resnet50_tb_full_trained.pth" goto get_models
if not exist "checkpoints\resnet50_brain_tumor_full\best_resnet50_brain_tumor_full_trained.pth" goto get_models
goto launch_app

:get_models
echo [2/3] Downloading the three Sehat Saathi research checkpoints...
".venv\Scripts\python.exe" scripts\download_models.py --model all
if errorlevel 1 goto setup_error

:launch_app
if not exist "data\voices\hi_IN-rohan-medium.onnx" goto get_hindi_voice
if not exist "data\voices\hi_IN-rohan-medium.onnx.json" goto get_hindi_voice
goto prepare_transcription

:get_hindi_voice
echo Downloading the optional Hindi speech voice...
".venv\Scripts\python.exe" -m piper_tts.download_voices hi_IN-rohan-medium --download-dir data\voices
if errorlevel 1 echo Hindi speech download failed. Text chat will still work.

:prepare_transcription
if exist "data\whisper-small\model.bin" goto prepare_screening
echo Downloading the local speech transcription model...
".venv\Scripts\python.exe" scripts\download_speech_model.py
if errorlevel 1 echo Speech transcription download failed. Typed chat will still work.

:prepare_screening
echo [3/4] Preparing image type screening...
".venv\Scripts\python.exe" scripts\download_screening_model.py
if errorlevel 1 goto setup_error
if not exist "data" mkdir data
powershell -NoProfile -Command "try { $h=Invoke-RestMethod 'http://127.0.0.1:8000/api/health' -TimeoutSec 2; if ($h.status -eq 'ok') { exit 0 } else { exit 1 } } catch { exit 1 }"
if not errorlevel 1 goto open_browser

echo [4/4] Starting the Sehat Saathi API...
powershell -NoProfile -Command "Start-Process -FilePath '%CD%\.venv\Scripts\python.exe' -ArgumentList @('-m','uvicorn','backend.main:app','--host','127.0.0.1','--port','8000') -WorkingDirectory '%CD%' -WindowStyle Hidden -RedirectStandardOutput '%CD%\data\server.log' -RedirectStandardError '%CD%\data\server-error.log'"
if errorlevel 1 goto setup_error

set /a attempts=0
:wait_for_server
powershell -NoProfile -Command "Start-Sleep -Seconds 2"
powershell -NoProfile -Command "try { $h=Invoke-RestMethod 'http://127.0.0.1:8000/api/health' -TimeoutSec 2; if ($h.status -eq 'ok') { exit 0 } else { exit 1 } } catch { exit 1 }"
if not errorlevel 1 goto open_browser
set /a attempts+=1
if %attempts% lss 15 goto wait_for_server
echo Sehat Saathi did not start. See data\server-error.log for details.
goto setup_error

:open_browser
echo Sehat Saathi is running at http://127.0.0.1:8000
start "" "http://127.0.0.1:8000"
echo You can close this window. The local API will keep running in the background.
exit /b 0

:no_python
echo Python 3.11 was not found. Install Python 3.11 from https://www.python.org/downloads/windows/ and run this file again.
goto setup_error

:setup_error
echo.
echo Setup or startup failed. Check the message above and README.md for troubleshooting.
pause
exit /b 1

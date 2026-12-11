# Start the local Label Studio for marking videos (data stays on this PC). UI: http://localhost:8080
Start-Job { Start-Sleep 10; Start-Process 'http://localhost:8080' } | Out-Null
& 'D:\tools\label-studio-venv\Scripts\python.exe' "$PSScriptRoot\run_label_studio.py" @args

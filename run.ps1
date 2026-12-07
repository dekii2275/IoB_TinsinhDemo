param(
    [ValidateSet('Setup','Experiments','Audio','Render','All')]
    [string]$Task = 'All'
)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$env:PYTHONIOENCODING = 'utf-8'
$taskPython = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'

function Invoke-PythonTask {
    param([string[]]$Arguments)
    & $taskPython @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Python task failed ($LASTEXITCODE): $Arguments" }
}

if (-not (Test-Path -LiteralPath $taskPython)) {
    python -m venv .venv
    if ($LASTEXITCODE -ne 0) { throw 'Unable to create .venv' }
    Invoke-PythonTask -Arguments @('-m','pip','install','-r','requirements.txt')
}
if ($Task -eq 'Setup') {
    Invoke-PythonTask -Arguments @('-m','pip','install','-r','requirements.txt')
    Invoke-PythonTask -Arguments @('-m','pip','check')
    exit 0
}
if ($Task -in @('All','Experiments')) {
    if (-not (Test-Path -LiteralPath 'data\NC_001422.1.fasta')) {
        Invoke-PythonTask -Arguments @('scripts\fetch_reference.py')
    }
    Invoke-PythonTask -Arguments @('-m','unittest','discover','-s','tests','-v')
    Invoke-PythonTask -Arguments @('scripts\run_experiments.py')
}
if ($Task -in @('All','Audio')) {
    Invoke-PythonTask -Arguments @('scripts\build_audio.py')
}
if ($Task -in @('All','Render')) {
    Invoke-PythonTask -Arguments @('scripts\render_video.py','--quality','full')
    Invoke-PythonTask -Arguments @('scripts\verify_video.py')
}

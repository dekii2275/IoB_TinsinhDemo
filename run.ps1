param(
    [ValidateSet('Setup','Web','Test','Experiments','Audio','Render','All')]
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
    Invoke-PythonTask -Arguments @('-m','pip','install','-r','backend\requirements.txt')
}
if ($Task -eq 'Setup') {
    Invoke-PythonTask -Arguments @('-m','pip','install','-r','backend\requirements.txt')
    Invoke-PythonTask -Arguments @('-m','pip','check')
    exit 0
}
if ($Task -eq 'Web') {
    Invoke-PythonTask -Arguments @('backend\scripts\serve_web.py')
    exit 0
}
if ($Task -eq 'Test') {
    Invoke-PythonTask -Arguments @('-m','unittest','discover','-s','backend\tests','-v')
    node --test 'frontend/tests/*.test.js'
    if ($LASTEXITCODE -ne 0) { throw 'Frontend tests failed' }
    exit 0
}
if ($Task -in @('All','Experiments')) {
    if (-not (Test-Path -LiteralPath 'data\NC_001422.1.fasta')) {
        Invoke-PythonTask -Arguments @('backend\scripts\fetch_reference.py')
    }
    Invoke-PythonTask -Arguments @('-m','unittest','discover','-s','backend\tests','-v')
    Invoke-PythonTask -Arguments @('backend\scripts\run_experiments.py')
}
if ($Task -in @('All','Audio')) {
    Invoke-PythonTask -Arguments @('backend\scripts\build_audio.py')
}
if ($Task -in @('All','Render')) {
    Invoke-PythonTask -Arguments @('backend\scripts\render_video.py','--quality','full')
    Invoke-PythonTask -Arguments @('backend\scripts\verify_video.py')
}

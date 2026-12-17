[CmdletBinding()]
param(
  [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$backendDirectory = Join-Path $projectRoot 'backend'
$frontendDirectory = Join-Path $projectRoot 'frontend'
$backendPython = Join-Path $backendDirectory '.venv\Scripts\python.exe'
$backendUrl = 'http://127.0.0.1:8000'
$frontendUrl = 'http://localhost:3000'

function Test-BackendReady {
  try {
    $response = Invoke-WebRequest -Uri "$backendUrl/health" -UseBasicParsing -TimeoutSec 3
    if ($response.StatusCode -ne 200) {
      return $false
    }

    return ($response.Content | ConvertFrom-Json).status -eq 'ok'
  } catch {
    return $false
  }
}

function Test-FrontendReady {
  try {
    $response = Invoke-WebRequest -Uri $frontendUrl -UseBasicParsing -TimeoutSec 3
    return $response.StatusCode -eq 200 -and $response.Content.Contains('Thedal Intelligence')
  } catch {
    return $false
  }
}

function Test-PortListening([int]$Port) {
  $listeners = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
  return $listeners.Count -gt 0
}

function Start-ProjectService {
  param(
    [string]$Name,
    [int]$Port,
    [string]$Url,
    [string]$WorkingDirectory,
    [string]$Command,
    [scriptblock]$ReadyCheck
  )

  if (& $ReadyCheck) {
    Write-Host "$Name is already running at $Url"
    return
  }

  if (Test-PortListening -Port $Port) {
    throw "Port $Port is occupied, but the expected $Name service is not responding at $Url. Close the other process using port $Port, then run this script again."
  }

  $childCommand = "`$host.UI.RawUI.WindowTitle = 'Thedal Intelligence - $Name'; $Command"
  $encodedCommand = [Convert]::ToBase64String(
    [Text.Encoding]::Unicode.GetBytes($childCommand)
  )
  $powershellPath = Join-Path $PSHOME 'powershell.exe'

  Start-Process `
    -FilePath $powershellPath `
    -ArgumentList @('-NoExit', '-EncodedCommand', $encodedCommand) `
    -WorkingDirectory $WorkingDirectory | Out-Null

  for ($attempt = 0; $attempt -lt 45; $attempt++) {
    Start-Sleep -Seconds 1
    if (& $ReadyCheck) {
      Write-Host "$Name is ready at $Url"
      return
    }
  }

  throw "$Name did not become ready at $Url. Check its PowerShell window for the startup error."
}

if (-not (Test-Path -LiteralPath $backendPython)) {
  throw "Backend virtual environment not found at '$backendPython'. Create it and install backend dependencies first; see backend\README.md."
}

if (-not (Test-Path -LiteralPath (Join-Path $frontendDirectory 'node_modules'))) {
  throw "Frontend dependencies not found. Run 'npm install' from the frontend folder, then run this script again."
}

if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
  throw 'npm was not found on PATH. Install Node.js, reopen PowerShell, and run this script again.'
}

Start-ProjectService `
  -Name 'Backend' `
  -Port 8000 `
  -Url $backendUrl `
  -WorkingDirectory $backendDirectory `
  -Command "& '$backendPython' -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload" `
  -ReadyCheck { Test-BackendReady }

Start-ProjectService `
  -Name 'Frontend' `
  -Port 3000 `
  -Url $frontendUrl `
  -WorkingDirectory $frontendDirectory `
  -Command 'npm run dev' `
  -ReadyCheck { Test-FrontendReady }

Write-Host "Thedal Intelligence is available at $frontendUrl"
if (-not $NoBrowser) {
  Start-Process $frontendUrl
}

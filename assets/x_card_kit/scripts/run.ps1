param(
  [Parameter(Mandatory=$true)][string]$Input,
  [Parameter(Mandatory=$true)][string]$Out,
  [string]$Providers = "firecrawl,tavily,brave,serply,jina",
  [int]$Workers = 4,
  [int]$ItemWorkers = 3
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$py = $env:DSH_PYTHON
if (-not $py -or -not (Test-Path $py)) {
  $cand = "C:\Users\35238\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"
  if (Test-Path $cand) { $py = $cand } else { $py = "python" }
}
$node = $env:DSH_NODE
if (-not $node -or -not (Test-Path $node)) {
  $cand = "C:\Users\35238\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
  if (Test-Path $cand) { $node = $cand } else { $node = "node" }
}
$env:DSH_NODE = $node
Write-Host "[run.ps1] python = $py"
Write-Host "[run.ps1] node   = $node"
& $py "$PSScriptRoot\run.py" --input $Input --out $Out --providers $Providers --workers $Workers --item-workers $ItemWorkers
exit $LASTEXITCODE

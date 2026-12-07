$ErrorActionPreference = 'Stop'

if (Test-Path node_modules) {
  Write-Output 'node_modules already exists.'
  exit 0
}

$worktrees = git worktree list --porcelain
$mainRoot = ($worktrees | Where-Object { $_ -like 'worktree *' } | Select-Object -First 1) -replace '^worktree ', ''

if (-not $mainRoot) {
  Write-Error 'Could not determine primary git worktree root.'
  exit 1
}

$target = Join-Path $mainRoot 'node_modules'
if (-not (Test-Path $target)) {
  Write-Error "Primary node_modules not found at $target. Run npm ci first."
  exit 1
}

cmd /c mklink /J node_modules "$target"
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

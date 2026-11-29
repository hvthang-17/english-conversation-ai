param(
  [string[]]$Group = @(),
  [switch]$Each,
  [long]$Seed = 20261128,
  [string]$EvidenceDirectory = '.runtime/br12/groups'
)
$ErrorActionPreference = 'Stop'
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$groups = Get-Content -Raw (Join-Path $PSScriptRoot 'mysql-test-groups.json') | ConvertFrom-Json -AsHashtable
if (-not $Group.Count) { $Group = @($groups.Keys | Sort-Object) }
foreach ($name in $Group) { if (-not $groups.ContainsKey($name)) { throw "Unknown module group: $name" } }
$evidence = [IO.Path]::GetFullPath((Join-Path $workspace $EvidenceDirectory))
if (-not $evidence.StartsWith($workspace + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Evidence must stay in the workspace.' }
New-Item -ItemType Directory -Force -Path $evidence | Out-Null
$batches = if ($Each) { $Group } else { @('combined') }
$previousArgs = [Environment]::GetEnvironmentVariable('MAVEN_ARGS', 'Process')
try {
  foreach ($batch in $batches) {
    $names = if ($Each) { @($batch) } else { $Group }
    $classes = @($names | ForEach-Object { $groups[$_] })
    $selector = $classes -join ','
    # Literal nested Java class names must retain '$'.
    $order = '-Dsurefire.runOrder=random -Djunit.jupiter.testmethod.order.default=org.junit.jupiter.api.MethodOrderer$Random'
    $env:MAVEN_ARGS = "-o -Dtest=$selector $order -Dsurefire.runOrder.random.seed=$Seed -Djunit.jupiter.execution.order.random.seed=$Seed"
    $started = [DateTime]::UtcNow
    $log = Join-Path $evidence "$batch.log"
    & (Join-Path $PSScriptRoot 'test-mysql.ps1') *> $log
    & (Join-Path $PSScriptRoot 'verify-module-reports.ps1') -Classes $classes -StartedAt $started -OutputPath (Join-Path $evidence "$batch-cases.json")
    Write-Output "PASS module=$batch seed=$Seed log=$log"
  }
} finally {
  if ($null -eq $previousArgs) { Remove-Item -LiteralPath Env:MAVEN_ARGS -ErrorAction SilentlyContinue }
  else { [Environment]::SetEnvironmentVariable('MAVEN_ARGS', $previousArgs, 'Process') }
}

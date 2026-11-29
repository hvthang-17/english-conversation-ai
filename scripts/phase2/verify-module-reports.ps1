param(
  [Parameter(Mandatory)][string[]]$Classes,
  [Parameter(Mandatory)][datetime]$StartedAt,
  [Parameter(Mandatory)][string]$OutputPath
)
$ErrorActionPreference = 'Stop'
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$manifest = Get-Content -Raw (Join-Path $workspace 'docs/development/backend-refactoring/evidence/br12-regression-manifest.json') | ConvertFrom-Json
$expected = @($manifest | Where-Object { $_.class -in $Classes })
if (-not $expected.Count) { throw 'Selector has no regression cases in the manifest.' }
$actual = @()
foreach ($class in $Classes) {
  $path = Join-Path $workspace "backend/target/surefire-reports/TEST-$class.xml"
  if (-not (Test-Path -LiteralPath $path)) { throw "Missing report: $class" }
  if ((Get-Item -LiteralPath $path).LastWriteTimeUtc -lt $StartedAt.ToUniversalTime()) { throw "Stale report: $class" }
  [xml]$report = Get-Content -LiteralPath $path -Raw
  foreach ($case in $report.SelectNodes('//testcase')) {
    $actual += [pscustomobject]@{
      class = [string]$case.classname
      method = ([string]$case.name).Split('(')[0]
      skipped = $null -ne $case.SelectSingleNode('skipped')
      failed = ($null -ne $case.SelectSingleNode('failure')) -or ($null -ne $case.SelectSingleNode('error'))
    }
  }
}
if ($actual.Count -ne $expected.Count) { throw "Case count mismatch: expected $($expected.Count), actual $($actual.Count)" }
foreach ($record in $expected) {
  $found = @($actual | Where-Object { $_.class -eq $record.class -and $_.method -eq $record.method })
  if ($found.Count -ne 1) { throw "Missing or duplicate case: $($record.method)" }
  $skip = $false
  foreach ($guard in $record.guard) {
    $name = [regex]::Match($guard, 'named\s*=\s*"([^"]+)"').Groups[1].Value
    $pattern = [regex]::Match($guard, 'matches\s*=\s*"([^"]+)"').Groups[1].Value
    $value = [Environment]::GetEnvironmentVariable($name, 'Process')
    if ($null -eq $value -or $value -cnotmatch ('\A(?:' + $pattern + ')\z')) { $skip = $true }
  }
  if ($found[0].skipped -ne $skip) { throw "Unexpected skip/execute condition: $($record.method)" }
  if ($found[0].failed) { throw "Failed case: $($record.method)" }
}
ConvertTo-Json -InputObject $actual -Depth 5 | Set-Content -LiteralPath $OutputPath -Encoding utf8
Write-Output "Verified by method/class/guard: $($actual.Count) cases, $(@($actual | Where-Object skipped).Count) skipped."

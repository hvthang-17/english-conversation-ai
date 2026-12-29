param(
  [Parameter(Mandatory)][datetime]$StartedAt,
  [Parameter(Mandatory)][string]$OutputPath,
  [switch]$AllowSkipped
)
$ErrorActionPreference = 'Stop'
$reports = Join-Path $PSScriptRoot '../../backend/target/surefire-reports'
$cases = @(foreach ($file in Get-ChildItem -LiteralPath $reports -Filter 'TEST-*.xml') {
  if ($file.LastWriteTimeUtc -lt $StartedAt.ToUniversalTime()) { continue }
  [xml]$report = Get-Content -LiteralPath $file.FullName -Raw
  foreach ($case in $report.SelectNodes('//testcase')) {
    $skip = $case.SelectSingleNode('skipped')
    $status = if ($case.SelectSingleNode('failure|error')) { 'failed' } elseif ($skip) { 'skipped' } else { 'passed' }
    # Only export the guard name. Surefire properties and captured output may contain secrets.
    $guard = if ($skip -and $skip.message -match 'Environment variable \[([A-Z0-9_]+)\]') { $Matches[1] }
    elseif ($skip) { 'OTHER' } else { $null }
    [pscustomobject]@{ class=$case.classname; method=$case.name; status=$status; guard=$guard }
  }
})
if (!$cases.Count) { throw 'No fresh Surefire reports' }
$cases = @($cases | Sort-Object class,method)
ConvertTo-Json -InputObject $cases -Depth 3 | Set-Content -LiteralPath $OutputPath -Encoding utf8
$cases | Group-Object status,guard | Select-Object Name,Count
if ($cases.status -contains 'failed') { throw 'One or more cases failed' }
if (!$AllowSkipped -and $cases.status -contains 'skipped') { throw 'Unexpected skip in a dedicated test suite' }

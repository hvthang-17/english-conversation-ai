param(
  [Parameter(Mandatory)][string]$FullRun,
  [Parameter(Mandatory)][string[]]$ModuleRuns
)
$ErrorActionPreference = 'Stop'
$full = Get-Content -LiteralPath (Join-Path $FullRun 'full.json') -Raw | ConvertFrom-Json
$verified = @{}
foreach ($dir in $ModuleRuns) {
  foreach ($file in Get-ChildItem -LiteralPath $dir -Filter '*.json' -File) {
    if ($file.BaseName -eq 'full') { continue }
    foreach ($case in Get-Content -LiteralPath $file.FullName -Raw | ConvertFrom-Json) {
      if ($case.status -ne 'passed') { throw "Incomplete suite $($file.BaseName)" }
      $verified["$($case.class)#$($case.method)"] = $file.BaseName
    }
  }
}
if (!$full -or $full.status -contains 'failed') { throw 'Missing or failing full suite' }
$results = foreach ($case in $full) {
  if ($case.status -ne 'skipped') { continue }
  $id = "$($case.class)#$($case.method)"
  $suite = $verified[$id]
  $result = if ($suite) { 'passed' } elseif ($id -eq 'vn.englishconversation.config.PhaseZeroMysqlTest#appliesV1AndRestartsOnTheSameDevelopmentSchema') {
    'excluded-development-schema'
  } else { 'unverified' }
  [pscustomobject]@{ test=$id; guard=$case.guard; suite=$suite; result=$result }
}
$results | Sort-Object guard,test | Export-Csv -Encoding utf8 -LiteralPath (Join-Path $FullRun 'skips.csv')
$results | Group-Object result,guard,suite | Select-Object Name,Count
if ($results.result -contains 'unverified') { throw 'Unverified skipped tests. See skips.csv.' }

param([string]$EvidenceDirectory = '.runtime/br13')
$ErrorActionPreference = 'Stop'
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$evidence = [IO.Path]::GetFullPath((Join-Path $workspace $EvidenceDirectory))
$runtime = [IO.Path]::GetFullPath((Join-Path $workspace '.runtime')) + [IO.Path]::DirectorySeparatorChar
if (-not $evidence.StartsWith($runtime, [StringComparison]::OrdinalIgnoreCase)) { throw 'Admission evidence must stay under workspace .runtime.' }
$previous = @{}
$settings = @{ BR13_ADMISSION_TEST='true'; BR_ADMISSION_EVIDENCE=$evidence; MAVEN_ARGS='-o -Dtest=AdmissionApplicationsMysqlTest,AiAdmissionServiceTest' }
foreach ($key in $settings.Keys) {
  $previous[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
  [Environment]::SetEnvironmentVariable($key, $settings[$key], 'Process')
}
try { & (Join-Path $PSScriptRoot 'test-mysql.ps1') }
finally {
  foreach ($key in $previous.Keys) {
    if ($null -eq $previous[$key]) { Remove-Item -LiteralPath "Env:$key" -ErrorAction SilentlyContinue }
    else { [Environment]::SetEnvironmentVariable($key, $previous[$key], 'Process') }
  }
}

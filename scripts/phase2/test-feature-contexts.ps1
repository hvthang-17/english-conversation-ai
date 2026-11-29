$ErrorActionPreference = 'Stop'
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$settings = @{
  APP_FEATURES_STAGE = 'FULL'
  MAVEN_OPTS = "-Xms32m -Xmx256m -Dmaven.repo.local=$workspace/.runtime/m2"
  MAVEN_USER_HOME = (Join-Path $workspace '.runtime/maven')
}
$previous = @{}
foreach ($key in $settings.Keys) {
  $previous[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
  [Environment]::SetEnvironmentVariable($key, $settings[$key], 'Process')
}
Push-Location $workspace
try {
  & backend/mvnw.cmd -o -f backend/pom.xml '-Dtest=FeatureConfigurationTest,ProfileControllerMatrixTest,StageSecurityTest,AdminActivityApiTest,HealthEndpointTest' test
  if ($LASTEXITCODE -ne 0) { throw 'Feature context checks failed.' }
} finally {
  Pop-Location
  foreach ($key in $previous.Keys) { if ($null -eq $previous[$key]) { Remove-Item -LiteralPath "Env:$key" -ErrorAction SilentlyContinue } else { [Environment]::SetEnvironmentVariable($key, $previous[$key], 'Process') } }
}

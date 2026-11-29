$ErrorActionPreference = 'Stop'
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$suffix = [Guid]::NewGuid().ToString('N').Substring(0, 12)
$database = "g1_test_$suffix"
$username = "g1_$suffix"
$password = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(24))
$mysql = Join-Path $workspace '.runtime/phase0/tools/mysql-8.4.13-winx64/bin/mysql.exe'
$adminFile = Join-Path $workspace '.runtime/phase0/mysql-admin.cnf'
$sql = "CREATE DATABASE $database CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci; CREATE USER '$username'@'127.0.0.1' IDENTIFIED BY '$password'; GRANT ALL PRIVILEGES ON $database.* TO '$username'@'127.0.0.1';"
$sql | & $mysql "--defaults-extra-file=$adminFile"
if ($LASTEXITCODE -ne 0) { throw 'Could not create isolated lifecycle schema.' }
$settings = @{
  APP_FEATURES_STAGE = 'ACCOUNT'
  G1_TEST_DB_URL = "jdbc:mysql://127.0.0.1:3307/$database`?connectionTimeZone=UTC"
  G1_MYSQL_TEST = 'true'
  PHASE1_MYSQL_TEST = 'false'
  SPRING_DATASOURCE_USERNAME = $username
  SPRING_DATASOURCE_PASSWORD = $password
  ADMIN_BOOTSTRAP_ENABLED = 'false'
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
  & backend/mvnw.cmd -o -f backend/pom.xml '-Dtest=AccountLifecycleMysqlTest,PasswordResetAvailabilityTest' test
  if ($LASTEXITCODE -ne 0) { throw 'Lifecycle MySQL checks failed.' }
} finally {
  Pop-Location
  foreach ($key in $previous.Keys) {
    if ($null -eq $previous[$key]) { Remove-Item -LiteralPath "Env:$key" -ErrorAction SilentlyContinue } else { [Environment]::SetEnvironmentVariable($key, $previous[$key], 'Process') }
  }
}
Write-Output "PASS: isolated lifecycle schema retained: $database. No existing schema reset."

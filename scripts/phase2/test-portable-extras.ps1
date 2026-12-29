# Các ca phụ cần schema trống riêng hoặc không thuộc selector của G1–G5.
$ErrorActionPreference = 'Stop'
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$mysql = Join-Path $workspace '.runtime/phase0/tools/mysql-8.4.13-winx64/bin/mysql.exe'
$adminFile = Join-Path $workspace '.runtime/phase0/mysql-admin.cnf'
$user = 'extras_' + [Guid]::NewGuid().ToString('N').Substring(0, 12)
$password = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(24))
$settings = @{
  APP_FEATURES_STAGE = 'ACCOUNT'
  ADMIN_BOOTSTRAP_ENABLED = 'false'
  MAIL_ENABLED = 'false'
  G1_MYSQL_TEST = 'true'
  G2_SEED_MYSQL_TEST = 'true'
  G3_UPGRADE_MYSQL_TEST = 'true'
  SPRING_DATASOURCE_USERNAME = $user
  SPRING_DATASOURCE_PASSWORD = $password
  ACTIVITY_DB_USER = $user
  ACTIVITY_DB_PASSWORD = $password
  MAVEN_OPTS = "-Xms32m -Xmx256m -Dmaven.repo.local=$workspace/.runtime/m2"
  MAVEN_USER_HOME = (Join-Path $workspace '.runtime/maven')
}
$schemas = @{
  G1_TEST_DB_URL = 'g1_test'
  G2_SEED_FRESH_DB_URL = 'g2_seed'
  G2_SEED_UPGRADE_DB_URL = 'g2_seed'
  G3_UPGRADE_DB_URL = 'g3_test'
  ACTIVITY_DB_URL = 'activity_test'
}
$sql = @("CREATE USER '$user'@'127.0.0.1' IDENTIFIED BY '$password';")
foreach ($key in $schemas.Keys) {
  $db = $schemas[$key] + '_' + [Guid]::NewGuid().ToString('N').Substring(0, 12)
  $sql += "CREATE DATABASE $db CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;"
  $sql += "GRANT ALL PRIVILEGES ON $db.* TO '$user'@'127.0.0.1';"
  $settings[$key] = "jdbc:mysql://127.0.0.1:3307/${db}?connectionTimeZone=UTC"
}
$sql | & $mysql "--defaults-extra-file=$adminFile"
if ($LASTEXITCODE -ne 0) { throw 'Could not prepare isolated schemas.' }
$previous = @{}
Push-Location $workspace
try {
  foreach ($key in $settings.Keys) {
    $previous[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
    [Environment]::SetEnvironmentVariable($key, $settings[$key], 'Process')
  }
  & backend/mvnw.cmd -o -f backend/pom.xml '-Dtest=SessionMysqlTest,ProductionCookieMysqlTest,StarterLessonSeedMysqlTest,StarterMaterialsMigrationMysqlTest,AdminActivityMysqlTest' test
  if ($LASTEXITCODE -ne 0) { throw 'Supplemental MySQL tests failed.' }
} finally {
  Pop-Location
  foreach ($key in $previous.Keys) {
    if ($null -eq $previous[$key]) { Remove-Item -LiteralPath "Env:$key" -ErrorAction SilentlyContinue }
    else { [Environment]::SetEnvironmentVariable($key, $previous[$key], 'Process') }
  }
}

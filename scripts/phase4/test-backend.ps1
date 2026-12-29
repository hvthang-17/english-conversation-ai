param(
  [ValidateSet('full','account-lifecycle','catalog-stage','materials','listening','pronunciation','portable-extras',
               'voice','context','coach','benchmarks','admission','reminder','journeys','p0-config')]
  [string[]]$Suite = @('full','account-lifecycle','catalog-stage','materials','listening','pronunciation',
                      'portable-extras','voice','context','coach','benchmarks','admission','p0-config')
)
$ErrorActionPreference = 'Stop'
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$run = Join-Path $workspace ('.runtime/phase4/regression-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $run | Out-Null
Write-Output "Evidence: $run"
$failed = @()
Push-Location $workspace
try {
  foreach ($name in $Suite) {
    $settings = @{
      MAVEN_ARGS = '-o'
      SERVER_ADDRESS = '127.0.0.1'
      MAIL_ENABLED = 'false'
      MAIL_REMINDERS_ENABLED = 'false'
      GEMINI_CHAT_ENABLED = 'false'
      PRONUNCIATION_AZURE_ENABLED = 'false'
      PRONUNCIATION_LOCAL_ENABLED = 'false'
      LISTENING_AZURE_ENABLED = 'false'
      LISTENING_AUDIO_DIRECTORY = (Join-Path $run "$name-listening")
      VOICE_TEMP_DIRECTORY = (Join-Path $run "$name-voice")
      PRONUNCIATION_AUDIO_DIRECTORY = (Join-Path $run "$name-pronunciation")
      ADMIN_BOOTSTRAP_ENABLED = 'false'
      CONVERSATION_PRONUNCIATION_ENABLED = 'false'
    }
    $script = 'test-mysql'
    $arguments = @{}
    switch ($name) {
      'full' { $settings.MAVEN_ARGS = '-o clean' }
      'p0-config' {
        $settings.P0_RUN_MYSQL_TEST = 'true'
        $settings.MAVEN_ARGS = '-o -Dapp.features.stage=BOOTSTRAP -Dtest=PhaseZeroMysqlTest#reportsOnlyTheMissingConfigurationName'
      }
      'voice' {
        $settings.G6_AZURE_FIXTURE = 'true'
        $settings.CONVERSATION_PRONUNCIATION_ENABLED = 'true'
        $settings.PRONUNCIATION_PROVIDER_DAILY_LIMIT = '40'
        $settings.MAVEN_ARGS = '-o -Dtest=VoicePracticeMysqlTest'
      }
      'context' {
        $settings.G62_CONTEXT_FIXTURE = 'true'
        $settings.CHAT_CONTEXT_LIMIT = '2400'
        $settings.MAVEN_ARGS = '-o -Dtest=PracticeMysqlTest#trimsOldContextAndKeepsLatestMessageAndStoredTranscript'
      }
      'coach' { $settings.MAVEN_ARGS = '-o -Dtest=TurnCoachMysqlTest,AssistantHelpMysqlTest,PronunciationQuotaMysqlTest,PronunciationComparisonMysqlTest' }
      'benchmarks' {
        $settings.ROUND2_QUEUE_BENCHMARK = 'true'
        $settings.ROUND3_AI_LATENCY = 'true'
        $settings.MAVEN_ARGS = '-o -Dtest=PronunciationWorkerBatchTest,AiLatencyMysqlTest'
      }
      'admission' {
        $script = 'test-admission'
        $arguments.EvidenceDirectory = [IO.Path]::GetRelativePath($workspace, (Join-Path $run 'admission'))
      }
      'reminder' {
        $settings.G8_MAILPIT_TEST = 'true'
        $settings.MAIL_ENABLED = 'true'
        $settings.MAIL_REMINDERS_ENABLED = 'true'
        $settings.MAIL_HOST = '127.0.0.1'
        $settings.MAIL_PORT = '11025'
        $settings.MAIL_FROM = 'reminders@example.test'
        $settings.MAIL_STARTTLS = 'false'
        $settings.MAIL_OUTBOX_KEY = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
        $settings.MAVEN_ARGS = '-o -Dtest=ReminderIntegrationMysqlTest#reminderWorkersSendOnceThroughMailpit -Dapp.mail.username= -Dapp.mail.password='
      }
      'journeys' {
        $settings.PHASE4_NODE = (Get-Command node.exe -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
        $settings.CONVERSATION_PRONUNCIATION_ENABLED = 'true'
        $settings.PRONUNCIATION_DAILY_REQUEST_LIMIT = '2'
        $settings.PRONUNCIATION_PROVIDER_DAILY_LIMIT = '40'
        $settings.MAVEN_ARGS = '-o -Dtest=LearningJourneyMysqlIT'
      }
      default { $script = "test-$name" }
    }
    $previous = @{}
    $started = [DateTime]::UtcNow
    $log = Join-Path $run "$name.log"
    $mailpit = $null
    try {
      if ($name -eq 'reminder') {
        $binary = (Resolve-Path '.runtime/g1-mailpit/mailpit.exe').Path
        $mailpit = Start-Process -FilePath $binary -WindowStyle Hidden -PassThru -ArgumentList @(
          '--listen','127.0.0.1:18025','--smtp','127.0.0.1:11025','--disable-version-check'
        )
        $ready = $false
        for ($i = 0; $i -lt 50 -and !$mailpit.HasExited; $i++) {
          Start-Sleep -Milliseconds 150
          $ports = @(Get-NetTCPConnection -State Listen -OwningProcess $mailpit.Id -ErrorAction SilentlyContinue)
          if ($ports.LocalPort -contains 18025 -and $ports.LocalPort -contains 11025) { $ready = $true; break }
        }
        if (!$ready) { throw 'A private Mailpit instance must own both loopback ports.' }
      }
      foreach ($key in $settings.Keys) {
        $previous[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
        [Environment]::SetEnvironmentVariable($key, $settings[$key], 'Process')
      }
      & (Join-Path $workspace "scripts/phase2/$script.ps1") @arguments *> $log
      & (Join-Path $PSScriptRoot 'save-cases.ps1') -StartedAt $started -OutputPath (Join-Path $run "$name.json") -AllowSkipped:($name -eq 'full')
      Write-Output "Completed $name"
    } catch {
      $failed += $name
      Write-Warning "Failed $name. See $log and check local prerequisites."
    } finally {
      if ($mailpit -and !$mailpit.HasExited) { $mailpit.Kill(); $mailpit.WaitForExit() }
      foreach ($key in $previous.Keys) {
        if ($null -eq $previous[$key]) { Remove-Item -LiteralPath "Env:$key" -ErrorAction SilentlyContinue }
        else { [Environment]::SetEnvironmentVariable($key, $previous[$key], 'Process') }
      }
    }
  }
} finally { Pop-Location }
if ($failed.Count) { throw "Failed suites: $($failed -join ', ')" }

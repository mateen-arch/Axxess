$ErrorActionPreference = 'Stop'
$env:NODE_ENV = 'test'
$env:DATABASE_URL = 'postgresql://qa_admin@127.0.0.1:54321/axxess_qa_full'
$env:JWT_SECRET = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
$env:PAYMENT_WEBHOOK_SECRET = ''
$env:SMTP_HOST = ''
$env:SMTP_PORT = ''
$env:SMTP_USER = ''
$env:SMTP_PASS = ''
$env:SMTP_FROM = ''
$env:EMAIL_FROM = ''
$env:EMAIL_WEBHOOK_URL = ''
$env:EMAIL_WEBHOOK_SECRET = ''
$env:BREVO_API_KEY = ''
$env:RESEND_API_KEY = ''

if ($env:DATABASE_URL -notmatch '^postgresql://[^@]+@127\.0\.0\.1:54321/axxess_qa_full$') { throw 'Refusing a non-local QA database URL.' }
$migrations = @('migrate.js', 'migrate-profile.js', 'migrate-intake.js', 'migrate-schedule.js', 'migrate-patient-charts.js', 'migrate-connect.js', 'migrate-orders.js', 'migrate-homehealth-master.js', 'migrate-episodes-messages.js', 'migrate-communication-notes.js', 'migrate-non-visit.js')
$results = @()
Push-Location (Join-Path $PSScriptRoot '..\backend\dist')
try {
  foreach ($migration in $migrations) {
    $log = Join-Path $PSScriptRoot "run-$migration.log"
    node $migration *> $log
    $code = $LASTEXITCODE
    $results += [pscustomobject]@{ Migration = $migration; ExitCode = $code }
    if ($code -ne 0) {
      $results | Export-Csv -NoTypeInformation -Path (Join-Path $PSScriptRoot 'migration-results.csv')
      Get-Content $log -Tail 25
      throw "Migration $migration failed with exit code $code; stopped without running subsequent migrations."
    }
  }
} finally { Pop-Location }
$results | Export-Csv -NoTypeInformation -Path (Join-Path $PSScriptRoot 'migration-results.csv')
$results | Format-Table -AutoSize

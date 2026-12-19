param(
  [ValidateSet('axxess_qa_steps12', 'axxess_qa_empty', 'axxess_qa_steps12_repeat', 'axxess_qa_empty_repeat', 'axxess_qa_full', 'axxess_qa_full_resumed')]
  [string]$Database = 'axxess_qa_steps12',
  [int]$Port = 5001,
  [switch]$RequireWebhookSecret,
  [int]$DatabasePort = 54321
)

$env:NODE_ENV = 'test'
$env:PORT = "$Port"
$env:DATABASE_URL = "postgresql://qa_admin@127.0.0.1:$DatabasePort/$Database"
$env:JWT_SECRET = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
$env:PAYMENT_WEBHOOK_SECRET = if ($RequireWebhookSecret) {
  [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
} else { '' }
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
$env:APP_BASE_URL = 'http://localhost:4173'

# dotenv's default override=false preserves all explicitly supplied process vars,
# including blank mail and webhook values above.
Push-Location (Join-Path $PSScriptRoot '..\backend')
try {
  npm start
  $backendExitCode = $LASTEXITCODE
} finally {
  Pop-Location
}
exit $backendExitCode

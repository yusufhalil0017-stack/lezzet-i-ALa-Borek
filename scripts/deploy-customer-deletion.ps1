$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$env:SUPABASE_TELEMETRY_DISABLED = '1'
$project = 'hbfillvcexyhsorbpmyl'

function Invoke-SupabaseCommand {
    param([string[]]$Arguments)
    & npx.cmd supabase @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Supabase command failed (exit $LASTEXITCODE). Stopping." }
}

Write-Host 'Checking the restaurant project and deletion prerequisites...'
Invoke-SupabaseCommand @('db', 'query', "--remote=$project", '--file', 'scripts/customer-deletion-preflight.sql', '--yes')
Write-Host 'Applying customer deletion eligibility function...'
Invoke-SupabaseCommand @('db', 'query', "--remote=$project", '--file', 'supabase/migrations/202612220001_customer_deletion_eligibility.sql', '--yes')
Write-Host 'Deploying the authenticated customer deletion function...'
Invoke-SupabaseCommand @('functions', 'deploy', 'delete-customer-account', "--remote=$project", '--use-api', '--yes')
Write-Host 'Verifying eligibility function exists...'
Invoke-SupabaseCommand @('db', 'query', "--remote=$project", '--read-only', '--file', 'scripts/customer-deletion-verify.sql')
Write-Host 'Deployment complete. Return to Codex for the disposable-account test.'

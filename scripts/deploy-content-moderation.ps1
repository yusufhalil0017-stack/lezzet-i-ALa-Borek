$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$env:SUPABASE_TELEMETRY_DISABLED = '1'
$project = 'hbfillvcexyhsorbpmyl'

function Invoke-ModerationSupabaseCommand {
    param([string[]]$Arguments)
    & npx.cmd supabase @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Supabase command failed (exit $LASTEXITCODE). Stopping." }
}

Write-Host "Deploying moderation to restaurant project $project."
Write-Host 'This does not change the avatar bucket public setting.'
Invoke-ModerationSupabaseCommand @('db', 'query', "--remote=$project", '--file', 'supabase/migrations/20261225084254_customer_content_moderation.sql', '--yes')
Invoke-ModerationSupabaseCommand @('functions', 'deploy', 'moderate-customer', "--remote=$project", '--use-api', '--yes')
Invoke-ModerationSupabaseCommand @('db', 'query', "--remote=$project", '--read-only', '--file', 'scripts/content-moderation-verify.sql')
Write-Host 'Backend deployed. Test with disposable accounts before releasing the updated app.'
Write-Host 'Private avatars must be activated separately after the signed-URL client is released.'

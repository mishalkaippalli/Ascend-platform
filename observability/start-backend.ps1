# Resolve paths from this script's location.
$backendDirectory = Join-Path $PSScriptRoot '..\backend'
$logDirectory = Join-Path $PSScriptRoot 'logs'

New-Item -ItemType Directory -Path $logDirectory -Force | Out-Null
$logFile = Join-Path $logDirectory 'http-errors.ndjson'

npm.cmd --prefix $backendDirectory run dev | ForEach-Object {
    Write-Output $_

    try {
        $record = ConvertFrom-Json -InputObject $_ -ErrorAction Stop
    } catch {
        return
    }

    # Copy HTTP errors to the file Alloy watches.
    if ($record.event -eq 'http_error') {
        [IO.File]::AppendAllText($logFile, $_ + [Environment]::NewLine)
    }
}

exit $LASTEXITCODE

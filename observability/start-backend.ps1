param(
    [ValidateScript({ $_ -ge 1 })]
    [int]$RetentionDays = 30
)

# Resolve paths from this script's location.
$backendDirectory = Join-Path $PSScriptRoot '..\backend'
$logDirectory = Join-Path $PSScriptRoot 'logs'
$dateCulture = [Globalization.CultureInfo]::InvariantCulture

New-Item -ItemType Directory -Path $logDirectory -Force | Out-Null

function Remove-ExpiredErrorLogs([DateTime]$today) {
    # Limit cleanup to capture files with a valid UTC date in their name.
    $files = Get-ChildItem -LiteralPath $logDirectory -Filter 'http-errors-*.ndjson' -File
    foreach ($file in $files) {
        if ($file.BaseName -notmatch '^http-errors-(\d{4}-\d{2}-\d{2})$') {
            continue
        }

        $fileDate = [DateTime]::MinValue
        $validDate = [DateTime]::TryParseExact(
            $Matches[1],
            'yyyy-MM-dd',
            $dateCulture,
            [Globalization.DateTimeStyles]::None,
            [ref]$fileDate
        )
        if ($validDate -and ($today - $fileDate).Days -ge $RetentionDays) {
            Remove-Item -LiteralPath $file.FullName -ErrorAction Continue
        }
    }
}

$captureDay = [DateTime]::UtcNow.Date
Remove-ExpiredErrorLogs $captureDay

npm.cmd --prefix $backendDirectory run dev | ForEach-Object {
    Write-Output $_

    try {
        $record = ConvertFrom-Json -InputObject $_ -ErrorAction Stop
    } catch {
        return
    }

    if ($record.event -eq 'http_error') {
        # Start a new file and prune the old ones on the first error of a new day.
        $today = [DateTime]::UtcNow.Date
        if ($today -ne $captureDay) {
            Remove-ExpiredErrorLogs $today
            $captureDay = $today
        }

        $logDate = $captureDay.ToString('yyyy-MM-dd', $dateCulture)
        $logFile = Join-Path $logDirectory "http-errors-$logDate.ndjson"
        [IO.File]::AppendAllText($logFile, $_ + [Environment]::NewLine)
    }
}

exit $LASTEXITCODE

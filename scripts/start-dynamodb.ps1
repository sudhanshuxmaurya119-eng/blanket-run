$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
$databasePath = Join-Path $projectRoot '.local/dynamodb'
if (-not (Test-Path (Join-Path $databasePath 'DynamoDBLocal.jar'))) {
  New-Item -ItemType Directory -Force $databasePath | Out-Null
  $archivePath = Join-Path $projectRoot '.local/dynamodb.zip'
  Invoke-WebRequest 'https://d1ni2b6xgvw0s0.cloudfront.net/dynamodb_local_latest.zip' -OutFile $archivePath
  Expand-Archive -LiteralPath $archivePath -DestinationPath $databasePath -Force
}
Push-Location $databasePath
try { java '-Djava.library.path=./DynamoDBLocal_lib' -jar DynamoDBLocal.jar -sharedDb -dbPath . -port 8000 }
finally { Pop-Location }

param(
  [Parameter(Mandatory = $true)][string]$ExpectedSubject,
  [string]$ReleaseDirectory = 'release',
  [string]$PackagePath = 'package.json'
)
$ErrorActionPreference = 'Stop'
$package = Get-Content -LiteralPath $PackagePath -Raw | ConvertFrom-Json
$version = $package.version
$files = @(
  "ZhiTu-$version-Windows-Setup.exe",
  "ZhiTu-$version-Windows-Portable.exe",
  "ZhiTu-$version-Windows-x64.zip"
)
function Assert-Signed([string]$FilePath) {
  if (!(Test-Path -LiteralPath $FilePath -PathType Leaf)) { throw "Missing file: $FilePath" }
  $signature = Get-AuthenticodeSignature -LiteralPath $FilePath
  if ($signature.Status -ne 'Valid') { throw "Invalid or missing Authenticode signature: $FilePath" }
  if ($signature.SignerCertificate.Subject -cne $ExpectedSubject) { throw "Unexpected signing identity: $FilePath" }
  if (!$signature.TimeStamperCertificate) { throw "Missing trusted timestamp: $FilePath" }
}
foreach ($name in $files[0..1]) { Assert-Signed (Join-Path $ReleaseDirectory $name) }
# Check the application actually inside the distributed ZIP, not only win-unpacked.
$temp = Join-Path ([IO.Path]::GetTempPath()) ("zhitu-signature-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $temp | Out-Null
try {
  $zipPath = Join-Path $ReleaseDirectory $files[2]
  if (!(Test-Path -LiteralPath $zipPath)) { throw 'Missing ZIP distribution.' }
  Expand-Archive -LiteralPath $zipPath -DestinationPath $temp
  $apps = @(Get-ChildItem -LiteralPath $temp -Filter ZhiTu.exe -File -Recurse)
  if ($apps.Count -ne 1) { throw 'ZIP must contain exactly one ZhiTu.exe.' }
  Assert-Signed $apps[0].FullName
  $metadata = $apps[0].VersionInfo
  if (($metadata.ProductVersion.Split('.')[0..2] -join '.') -ne $version) { throw 'ZIP application version mismatch.' }
  if ($metadata.CompanyName -ne $package.author) { throw 'ZIP application company mismatch.' }
} finally {
  $resolved = (Resolve-Path -LiteralPath $temp).Path
  $tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd([IO.Path]::DirectorySeparatorChar)
  if ([IO.Path]::GetDirectoryName($resolved) -ne $tempRoot -or
      [IO.Path]::GetFileName($resolved) -notmatch '^zhitu-signature-[0-9a-f-]{36}$') {
    throw 'Refusing cleanup outside the expected temporary directory.'
  }
  Remove-Item -LiteralPath $resolved -Recurse -Force
}
$hashes = foreach ($name in $files) {
  $hash = Get-FileHash -LiteralPath (Join-Path $ReleaseDirectory $name) -Algorithm SHA256
  "$($hash.Hash.ToLowerInvariant())  $name"
}
$hashes | Set-Content -LiteralPath (Join-Path $ReleaseDirectory 'SHA256SUMS.txt') -Encoding utf8NoBOM
Write-Output 'Installer, portable launcher and ZIP application signatures and timestamps verified.'

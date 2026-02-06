# Generate SSL certificates using Docker (for Windows)
# Run this from the project root in PowerShell

$CertDir = "docker/nginx/certs"

# Create directory if it doesn't exist
New-Item -ItemType Directory -Force -Path $CertDir

# Generate self-signed certificate using Docker
docker run --rm -v "${PWD}/${CertDir}:/certs" alpine/openssl req `
  -x509 `
  -nodes `
  -days 365 `
  -newkey rsa:2048 `
  -keyout /certs/localhost.key `
  -out /certs/localhost.crt `
  -subj "/C=IN/ST=Local/L=Local/O=Sentinel/CN=localhost" `
  -addext "subjectAltName=DNS:localhost,DNS:sentinel.local"

Write-Host "SSL certificates generated in $CertDir"
Write-Host "  - localhost.crt"
Write-Host "  - localhost.key"

# SSL Certificates for Local Development

This directory should contain:

- `localhost.crt` - SSL certificate
- `localhost.key` - SSL private key

## Generate Certificates

### Option 1: Using Docker (Recommended)

**On Windows (PowerShell):**

```powershell
.\scripts\generate-certs.ps1
```

**On Linux/Mac:**

```bash
./scripts/generate-certs.sh
```

### Option 2: Using OpenSSL directly

If you have OpenSSL installed:

```bash
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout localhost.key \
  -out localhost.crt \
  -subj "/C=IN/ST=Local/L=Local/O=Sentinel/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,DNS:sentinel.local"
```

## Trust the Certificate

To avoid browser warnings, add the certificate to your system's trusted certificates:

**Windows:** Double-click `localhost.crt` → Install Certificate → Local Machine → Trusted Root Certification Authorities

**Mac:** `sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain localhost.crt`

**Linux:** Copy to `/usr/local/share/ca-certificates/` and run `sudo update-ca-certificates`

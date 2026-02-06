#!/bin/bash
# Generate self-signed SSL certificates for local development
# Run this script from the project root

CERT_DIR="docker/nginx/certs"

# Create directory if it doesn't exist
mkdir -p "$CERT_DIR"

# Generate self-signed certificate
docker run --rm -v "$(pwd)/$CERT_DIR:/certs" alpine/openssl req \
  -x509 \
  -nodes \
  -days 365 \
  -newkey rsa:2048 \
  -keyout /certs/localhost.key \
  -out /certs/localhost.crt \
  -subj "/C=IN/ST=Local/L=Local/O=Sentinel/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,DNS:sentinel.local"

echo "SSL certificates generated in $CERT_DIR"
echo "  - localhost.crt"
echo "  - localhost.key"

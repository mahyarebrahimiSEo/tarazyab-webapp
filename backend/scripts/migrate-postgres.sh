#!/bin/sh
# ========================================================
# TarazYab Production DB Migration & Engine Switch Script
# Switches schema.prisma datasource to PostgreSQL and deploys
# ========================================================

set -e

SCHEMA_FILE="prisma/schema.prisma"
BACKUP_FILE="prisma/schema.prisma.bak"

echo "[*] Preparing TarazYab Prisma Schema for PostgreSQL..."

if [ ! -f "$BACKUP_FILE" ]; then
  cp "$SCHEMA_FILE" "$BACKUP_FILE"
fi

# Switch provider from sqlite to postgresql
sed -i 's/provider *= *"sqlite"/provider = "postgresql"/' "$SCHEMA_FILE"

echo "[*] Generating Prisma Client for PostgreSQL..."
npx prisma generate

echo "[*] Running Prisma DB Push / Migrations..."
npx prisma db push --accept-data-loss

echo "[*] Seeding production default institutes and superadmin..."
npm run prisma:seed || true

echo "[+] Database migration to PostgreSQL completed successfully."

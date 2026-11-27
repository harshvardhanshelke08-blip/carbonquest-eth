#!/bin/bash
# ==============================================================================
# CarbonQuest - One-Click All-in-One Startup Script
# Starts PostgreSQL, Backend API, Web App, and Public Global HTTPS Tunnel
# ==============================================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "======================================================================"
echo "🌿 Starting CarbonQuest Ecosystem..."
echo "======================================================================"

# 1. Start Docker & PostgreSQL
echo "[1/5] Checking Docker & PostgreSQL..."
if ! docker info >/dev/null 2>&1; then
  echo "  › Docker daemon not detected. Attempting to start Docker Desktop..."
  open -a Docker 2>/dev/null || true
  for i in {1..15}; do
    if docker info >/dev/null 2>&1; then
      break
    fi
    sleep 2
  done
fi

if docker ps -a --format '{{.Names}}' | grep -q "^carbonquest-postgres$"; then
  if ! docker ps --format '{{.Names}}' | grep -q "^carbonquest-postgres$"; then
    echo "  › Starting carbonquest-postgres container..."
    docker start carbonquest-postgres >/dev/null
  else
    echo "  › carbonquest-postgres container is already running."
  fi
else
  echo "  › Creating and starting carbonquest-postgres container..."
  docker run --name carbonquest-postgres \
    -e POSTGRES_USER=carbonquest \
    -e POSTGRES_PASSWORD=carbonquest_secure_password_2026 \
    -e POSTGRES_DB=carbonquest \
    -p 5432:5432 \
    -d postgres:16-alpine >/dev/null
  sleep 3
fi

# 2. Database Sync & Verifiers Seed
echo "[2/5] Ensuring Database & Verifiers are up to date..."
(cd backend && npx prisma db push --skip-generate >/dev/null 2>&1 || true)
(cd backend && npx tsx prisma/add_verifiers.ts >/dev/null 2>&1 || true)

# 3. Export Web Bundle (if dist missing or forced)
if [ ! -d "dist" ] || [ ! -f "dist/index.html" ]; then
  echo "[3/5] Exporting React Native Web bundle to dist/..."
  npx expo export -p web
else
  echo "[3/5] Production web distribution dist/ ready."
fi

# 4. Start Unified Backend Server (Serves API + Web App on port 5001)
echo "[4/5] Starting Unified Server (API + Web Frontend) on port 5001..."
pkill -f "tsx watch src/index.ts" 2>/dev/null || true
pkill -f "node dist/index.js" 2>/dev/null || true

cd backend
nohup npx tsx watch src/index.ts > ../server.log 2>&1 &
SERVER_PID=$!
cd ..

# Wait for server to become healthy
for i in {1..20}; do
  if curl -s http://localhost:5001/api/health | grep -q "healthy"; then
    break
  fi
  sleep 1
done

# 5. Start Public HTTPS Cloudflare Tunnel
echo "[5/5] Establishing Cloudflare Tunnel (High-Speed Global CDN, Zero Throttling)..."
pkill -f "cloudflared tunnel" 2>/dev/null || true
rm -f tunnel.log

./cloudflared tunnel --url http://localhost:5001 > tunnel.log 2>&1 &
TUNNEL_PID=$!

PUBLIC_URL=""
for i in {1..20}; do
  PUBLIC_URL=$(grep -oE "https://[a-zA-Z0-9.-]+\.trycloudflare\.com" tunnel.log | tail -n 1 || true)
  if [ -n "$PUBLIC_URL" ]; then
    break
  fi
  sleep 1
done

LOCAL_IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "127.0.0.1")

echo ""
echo "======================================================================"
echo "🎉 CarbonQuest is Live & Accessible Globally!"
echo "======================================================================"
echo ""
if [ -n "$PUBLIC_URL" ]; then
  echo "🌐 UNIVERSAL ONE-CLICK LINK (Any Device, Any Network, Anywhere):"
  echo "   $PUBLIC_URL"
  echo ""
  echo "   📱 On Mobile Phone / iPad / Android:"
  echo "      1. Tap the link above in Chrome or Safari."
  echo "      2. Tap Share / Menu > 'Add to Home Screen' to use it like a Google Play Store app!"
  echo "      3. Or paste into MetaMask Mobile browser to link your Web3 wallet in 1 tap."
  echo ""
fi
echo "💻 LOCAL ACCESS:"
echo "   App & API:         http://localhost:5001"
echo "   Verifier Portal:   http://localhost:5001/verifier-portal"
echo "   Admin Console:     http://localhost:5001/admin-portal"
echo "   Local Wi-Fi IP:    http://${LOCAL_IP}:5001"
echo ""
echo "👥 MULTI-VERIFIER LOGIN ACCOUNTS (Password: verifier123):"
echo "   Auditor 1 (Lead):     verifier1@carbonquest.eco"
echo "   Auditor 2 (GIS):      verifier2@carbonquest.eco"
echo "   Auditor 3 (Biomass):  verifier3@carbonquest.eco"
echo "   Baseline Auditor:     auditor@carbonquest.eco"
echo ""
echo "🦊 METAMASK INTEGRATION:"
echo "   - On Web (Desktop): Click 'Connect MetaMask' in the Web3 Ledger screen."
echo "   - On Mobile: Open the Universal Link inside MetaMask app browser or tap 'Open in MetaMask App'."
echo "   - Instant Testing: Click 'Connect Verified Demo Wallet' to test without installing MetaMask."
echo "======================================================================"

# Keep running in foreground if run interactively
if [ -t 0 ]; then
  echo "Press [Ctrl+C] to stop all services."
  trap "kill $SERVER_PID $TUNNEL_PID 2>/dev/null; exit 0" SIGINT SIGTERM
  wait $SERVER_PID
fi

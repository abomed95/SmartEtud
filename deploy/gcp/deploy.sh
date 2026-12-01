#!/usr/bin/env bash
# Construit l'image, applique les migrations et déploie sur Cloud Run (via Cloud Build).
# Usage : PROJECT_ID=mon-projet BUCKET=mon-bucket [CLIENT_URL=https://aqoon.unefd.dj] ./deploy/gcp/deploy.sh
set -euo pipefail
# Valeurs par défaut déduites de Cloud Shell : plus besoin de « export » à chaque session
PROJECT_ID="${PROJECT_ID:-$(gcloud config get-value project 2>/dev/null)}"
: "${PROJECT_ID:?Définissez PROJECT_ID (ou : gcloud config set project VOTRE_PROJET)}"
REGION="${REGION:-europe-west1}"
# Session Cloud Shell sans compte connecté : on s'arrête plutôt que de deviner
if [ -z "$(gcloud auth list --filter=status:ACTIVE --format='value(account)' 2>/dev/null)" ]; then
  echo "❌ Aucun compte Google connecté. Lancez : gcloud auth login   puis relancez ce script." >&2
  exit 1
fi
BUCKET="${BUCKET:-${PROJECT_ID}-aqoon-videos}"
SA="${SA:-aqoon-run@${PROJECT_ID}.iam.gserviceaccount.com}"
SERVICE="${SERVICE:-aqoon-unefd}"
# Instance Cloud SQL : celle déjà branchée sur le service s'il existe, sinon aqoon-pg
if [ -z "${SQL_INSTANCE:-}" ]; then
  if gcloud run services describe "$SERVICE" --region="$REGION" --project="$PROJECT_ID" --format='value(metadata.name)' >/dev/null 2>&1; then
    CONN="$(gcloud run services describe "$SERVICE" --region="$REGION" --project="$PROJECT_ID" \
      --format='value(spec.template.metadata.annotations."run.googleapis.com/cloudsql-instances")')"
    SQL_INSTANCE="${CONN##*:}"
    [ -n "$SQL_INSTANCE" ] || { echo "❌ Instance Cloud SQL introuvable sur $SERVICE : précisez SQL_INSTANCE=..." >&2; exit 1; }
  else
    SQL_INSTANCE="aqoon-pg"   # premier déploiement : instance créée par setup.sh
  fi
fi
echo "▶ Projet $PROJECT_ID · région $REGION · base $SQL_INSTANCE"
CLIENT_URL="${CLIENT_URL:-}"

cd "$(dirname "$0")/../.."
BUILD_SA="projects/${PROJECT_ID}/serviceAccounts/aqoon-build@${PROJECT_ID}.iam.gserviceaccount.com"
gcloud builds submit --project="$PROJECT_ID" --region="$REGION" --service-account="$BUILD_SA" \
  --config=deploy/gcp/cloudbuild.yaml \
  --substitutions="_REGION=$REGION,_BUCKET=$BUCKET,_SA=$SA,_SERVICE=$SERVICE,_SQL_INSTANCE=$SQL_INSTANCE,_CLIENT_URL=$CLIENT_URL" .

URL="$(gcloud run services describe "$SERVICE" --region="$REGION" --project="$PROJECT_ID" --format='value(status.url)')"
echo "✅ Déployé : $URL"
curl -fsS "$URL/api/health" && echo

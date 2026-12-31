#!/usr/bin/env bash
set -euo pipefail

if [[ $# -eq 0 ]]; then
  echo "Usage: $0 <login | build-image [tag] | terraform-subcommand [args...]>" >&2
  exit 1
fi

: "${GCP_ACCOUNT:?Set GCP_ACCOUNT (personal Google account email)}"
: "${GCP_PROJECT:?Set GCP_PROJECT (personal GCP project ID)}"

export CLOUDSDK_CONFIG="${CLOUDSDK_CONFIG:-$HOME/.config/gcloud-personal-inkbevel}"
REGION="${REGION:-us-east4}"
SERVICE_NAME="${SERVICE_NAME:-inkbevel-margin-shield}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
ADC_FILE="${CLOUDSDK_CONFIG}/application_default_credentials.json"

verify_isolated_account() {
  local active
  active="$(gcloud auth list --filter=status:ACTIVE --format='value(account)' 2>/dev/null | head -n 1 || true)"
  if [[ -z "$active" ]]; then
    echo "Error: No active account in $CLOUDSDK_CONFIG. Run '$0 login' first." >&2
    exit 1
  fi
  if [[ "$(printf '%s' "$active" | tr '[:upper:]' '[:lower:]')" != "$(printf '%s' "$GCP_ACCOUNT" | tr '[:upper:]' '[:lower:]')" ]]; then
    echo "Error: Active account '$active' does not match GCP_ACCOUNT '$GCP_ACCOUNT'." >&2
    exit 1
  fi
}

case "$1" in
  login)
    mkdir -p "$CLOUDSDK_CONFIG"
    gcloud auth login "$GCP_ACCOUNT"
    gcloud config set account "$GCP_ACCOUNT"
    gcloud config set project "$GCP_PROJECT"
    gcloud auth application-default login --project="$GCP_PROJECT"
    ;;
  build-image)
    verify_isolated_account
    TAG="${2:-latest}"
    IMAGE_URI="${REGION}-docker.pkg.dev/${GCP_PROJECT}/${SERVICE_NAME}/${SERVICE_NAME}:${TAG}"
    gcloud --account="$GCP_ACCOUNT" --project="$GCP_PROJECT" builds submit "$REPO_ROOT" --tag "$IMAGE_URI"
    echo "IMAGE_URI=${IMAGE_URI}"
    ;;
  *)
    verify_isolated_account
    [[ -f "$ADC_FILE" ]] || { echo "Missing ADC file: $ADC_FILE" >&2; exit 1; }
    export GOOGLE_APPLICATION_CREDENTIALS="$ADC_FILE"
    export TF_VAR_project_id="$GCP_PROJECT"
    export TF_VAR_personal_gcp_account="$GCP_ACCOUNT"
    [[ -f "${PWD}/versions.tf" ]] || cd "$SCRIPT_DIR"
    exec terraform "$@"
    ;;
esac

#!/usr/bin/env bash
set -euo pipefail

REPO="MoTruong/PulseDesk"
APP_NAME="PulseDesk"
DEB_PACKAGE="pulsedesk-activity-tracker"
API_BASE="https://api.github.com/repos/${REPO}/releases"

VERSION="${PULSEDESK_VERSION:-latest}"
DRY_RUN=0

usage() {
  cat <<'EOF'
PulseDesk CLI Installer (Linux .deb / macOS .dmg)

Usage:
  curl -fsSL https://raw.githubusercontent.com/MoTruong/PulseDesk/main/scripts/install.sh | bash
  curl -fsSL https://raw.githubusercontent.com/MoTruong/PulseDesk/main/scripts/install.sh | bash -s -- [options]

Options:
  --version <tag>   Install a specific release tag (e.g. v1.1.0). Default: latest
  --dry-run         Show what would be downloaded and installed without making changes
  -h, --help        Show this help message

Environment variables:
  PULSEDESK_VERSION Same as --version
EOF
}

log() {
  printf '[PulseDesk] %s\n' "$*"
}

warn() {
  printf '[PulseDesk] WARNING: %s\n' "$*" >&2
}

die() {
  printf '[PulseDesk] ERROR: %s\n' "$*" >&2
  exit 1
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --version)
      [ "$#" -ge 2 ] || die "Missing value for --version"
      VERSION="$2"
      shift 2
      ;;
    --version=*)
      VERSION="${1#*=}"
      shift
      ;;
    --dry-run)
      DRY_RUN=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      die "Unknown option: $1 (use --help for usage)"
      ;;
  esac
done

have_cmd() {
  command -v "$1" >/dev/null 2>&1
}

fetch_text() {
  local url="$1"
  if have_cmd curl; then
    curl -fsSL -H "Accept: application/vnd.github+json" -H "User-Agent: PulseDesk-Installer" "$url"
  elif have_cmd wget; then
    wget -qO- --header="Accept: application/vnd.github+json" --header="User-Agent: PulseDesk-Installer" "$url"
  else
    die "Neither curl nor wget is installed. Please install curl and try again."
  fi
}

download_file() {
  local url="$1"
  local dest="$2"
  if have_cmd curl; then
    curl -fL --progress-bar "$url" -o "$dest"
  elif have_cmd wget; then
    wget --show-progress -qO "$dest" "$url"
  else
    die "Neither curl nor wget is installed."
  fi
}

run_as_root() {
  if [ "$(id -u)" -eq 0 ]; then
    "$@"
  elif have_cmd sudo; then
    sudo "$@"
  else
    die "Root privileges are required to run: $* (install sudo or run as root)"
  fi
}

OS="$(uname -s)"
ARCH_RAW="$(uname -m)"

case "$OS" in
  Linux)  PLATFORM="linux" ;;
  Darwin) PLATFORM="darwin" ;;
  *)      die "Unsupported operating system: ${OS}. For Windows, use scripts/install.ps1." ;;
esac

case "$ARCH_RAW" in
  x86_64|amd64)  ARCH="amd64" ;;
  arm64|aarch64) ARCH="arm64" ;;
  *)             die "Unsupported CPU architecture: ${ARCH_RAW}" ;;
esac

if [ "$VERSION" = "latest" ]; then
  RELEASE_API="${API_BASE}/latest"
else
  case "$VERSION" in
    v*) TAG="$VERSION" ;;
    *)  TAG="v${VERSION}" ;;
  esac
  RELEASE_API="${API_BASE}/tags/${TAG}"
fi

log "Checking GitHub Releases (${REPO}, target: ${VERSION}, platform: ${PLATFORM}/${ARCH})..."
RELEASE_JSON="$(fetch_text "$RELEASE_API")" || die "Failed to fetch release metadata from ${RELEASE_API}"

RESOLVED_TAG="$(printf '%s' "$RELEASE_JSON" | grep -oE '"tag_name"[[:space:]]*:[[:space:]]*"[^"]+"' | head -n 1 | sed -E 's/^"tag_name"[[:space:]]*:[[:space:]]*"([^"]+)"$/\1/')"
[ -n "$RESOLVED_TAG" ] || die "Could not determine release tag from GitHub API response."

ALL_URLS="$(printf '%s' "$RELEASE_JSON" | grep -oE '"browser_download_url"[[:space:]]*:[[:space:]]*"[^"]+"' | sed -E 's/^"browser_download_url"[[:space:]]*:[[:space:]]*"([^"]+)"$/\1/')"

pick_asset_url() {
  local ext="$1"
  local arch_regex="$2"
  local matched=""
  matched="$(printf '%s\n' "$ALL_URLS" | grep -iE "\.${ext}$" | grep -iE "$arch_regex" | head -n 1 || true)"
  if [ -z "$matched" ]; then
    matched="$(printf '%s\n' "$ALL_URLS" | grep -iE "\.${ext}$" | head -n 1 || true)"
  fi
  printf '%s' "$matched"
}

if [ "$ARCH" = "arm64" ]; then
  ARCH_REGEX="(arm64|aarch64)"
else
  ARCH_REGEX="(amd64|x64|x86_64)"
fi

if [ "$PLATFORM" = "linux" ]; then
  ASSET_URL="$(pick_asset_url "deb" "$ARCH_REGEX")"
  [ -n "$ASSET_URL" ] || die "No Linux .deb installer found in release ${RESOLVED_TAG}."
else
  ASSET_URL="$(pick_asset_url "dmg" "$ARCH_REGEX")"
  [ -n "$ASSET_URL" ] || die "No macOS .dmg installer found in release ${RESOLVED_TAG}."
  if [ "$ARCH" = "amd64" ] && printf '%s' "$ASSET_URL" | grep -qiE '(arm64|aarch64)'; then
    die "Release ${RESOLVED_TAG} only provides an Apple Silicon (arm64) macOS build, which cannot run on Intel Macs."
  fi
fi

ASSET_NAME="${ASSET_URL##*/}"
log "Found release ${RESOLVED_TAG}: ${ASSET_NAME}"

if [ "$DRY_RUN" -eq 1 ]; then
  log "[dry-run] Would download: ${ASSET_URL}"
  if [ "$PLATFORM" = "linux" ]; then
    log "[dry-run] Would install Debian package via apt-get/dpkg (${DEB_PACKAGE})"
  else
    log "[dry-run] Would mount DMG and copy ${APP_NAME}.app to /Applications/${APP_NAME}.app"
    log "[dry-run] Would clear com.apple.quarantine attribute on /Applications/${APP_NAME}.app"
  fi
  exit 0
fi

TMP_DIR="$(mktemp -d)"
MOUNT_DIR=""

cleanup() {
  if [ -n "$MOUNT_DIR" ] && [ -d "$MOUNT_DIR" ]; then
    hdiutil detach "$MOUNT_DIR" -quiet >/dev/null 2>&1 || true
  fi
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

DOWNLOAD_PATH="${TMP_DIR}/${ASSET_NAME}"
log "Downloading ${ASSET_NAME}..."
download_file "$ASSET_URL" "$DOWNLOAD_PATH"

if [ "$PLATFORM" = "linux" ]; then
  have_cmd dpkg || die "dpkg is required to install .deb packages on Linux."

  # Gracefully stop existing PulseDesk instance before upgrading
  pkill -f "/opt/PulseDesk/" >/dev/null 2>&1 || true
  pkill -x "${DEB_PACKAGE}" >/dev/null 2>&1 || true

  log "Installing ${ASSET_NAME}..."
  if have_cmd apt-get; then
    run_as_root apt-get install -y "$DOWNLOAD_PATH"
  else
    run_as_root dpkg -i "$DOWNLOAD_PATH" || die "dpkg installation failed. Run 'sudo apt-get install -f' to fix missing dependencies."
  fi

  if have_cmd update-desktop-database; then
    run_as_root update-desktop-database -q /usr/share/applications >/dev/null 2>&1 || true
  fi
  if have_cmd gtk-update-icon-cache; then
    run_as_root gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
  fi

  log "PulseDesk ${RESOLVED_TAG} installed successfully!"
  log "Launch it from your Applications menu or run: ${DEB_PACKAGE}"
else
  # macOS installation from DMG
  if pgrep -x "$APP_NAME" >/dev/null 2>&1; then
    log "Closing running ${APP_NAME}..."
    osascript -e "tell application \"${APP_NAME}\" to quit" >/dev/null 2>&1 || true
    sleep 1
    pkill -x "$APP_NAME" >/dev/null 2>&1 || true
  fi

  MOUNT_DIR="${TMP_DIR}/dmg-mount"
  mkdir -p "$MOUNT_DIR"

  log "Mounting ${ASSET_NAME}..."
  hdiutil attach "$DOWNLOAD_PATH" -nobrowse -readonly -mountpoint "$MOUNT_DIR" -quiet

  APP_BUNDLE="$(find "$MOUNT_DIR" -maxdepth 2 -name "*.app" -print -quit)"
  [ -n "$APP_BUNDLE" ] || die "Could not locate ${APP_NAME}.app inside ${ASSET_NAME}."

  TARGET_APP="/Applications/${APP_NAME}.app"
  log "Installing to ${TARGET_APP}..."
  if [ -w "/Applications" ]; then
    rm -rf "$TARGET_APP"
    ditto "$APP_BUNDLE" "$TARGET_APP"
    xattr -dr com.apple.quarantine "$TARGET_APP" >/dev/null 2>&1 || true
  else
    run_as_root rm -rf "$TARGET_APP"
    run_as_root ditto "$APP_BUNDLE" "$TARGET_APP"
    run_as_root xattr -dr com.apple.quarantine "$TARGET_APP" >/dev/null 2>&1 || true
  fi

  hdiutil detach "$MOUNT_DIR" -quiet >/dev/null 2>&1 || true
  MOUNT_DIR=""

  log "PulseDesk ${RESOLVED_TAG} installed successfully to ${TARGET_APP}!"
  log "Launch it from Applications or run: open -a \"${APP_NAME}\""
fi

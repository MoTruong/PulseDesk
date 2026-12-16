#!/usr/bin/env bash
set -euo pipefail

APP_NAME="PulseDesk"
APP_ID="vn.pulsedesk.activitytracker"
DEB_PACKAGE="pulsedesk-activity-tracker"

KEEP_DATA=0
ASSUME_YES=0
DRY_RUN=0

usage() {
  cat <<'EOF'
PulseDesk Complete Uninstaller (Linux / macOS)

Removes the PulseDesk application, autostart/login item, caches, preferences,
and (by default) all local user data including activity logs and daily .txt notes.

Usage:
  curl -fsSL https://raw.githubusercontent.com/MoTruong/PulseDesk/main/scripts/uninstall.sh | bash
  curl -fsSL https://raw.githubusercontent.com/MoTruong/PulseDesk/main/scripts/uninstall.sh | bash -s -- [options]

Options:
  --keep-data   Uninstall app, autostart, and caches, but KEEP activity logs & daily .txt notes
  -y, --yes     Skip confirmation prompt (non-interactive)
  --dry-run     Preview everything that would be removed without deleting anything
  -h, --help    Show this help message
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
    --keep-data)
      KEEP_DATA=1
      shift
      ;;
    -y|--yes|--purge)
      ASSUME_YES=1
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

run_as_root() {
  if [ "$(id -u)" -eq 0 ]; then
    "$@"
  elif have_cmd sudo; then
    sudo "$@"
  else
    die "Root privileges are required to run: $* (install sudo or run as root)"
  fi
}

remove_path() {
  local target="$1"
  local use_root="${2:-0}"
  if [ ! -e "$target" ] && [ ! -L "$target" ]; then
    return 0
  fi
  if [ "$DRY_RUN" -eq 1 ]; then
    log "[dry-run] Would remove: ${target}"
    return 0
  fi
  log "Removing: ${target}"
  if [ "$use_root" -eq 1 ]; then
    run_as_root rm -rf "$target"
  else
    rm -rf "$target"
  fi
}

OS="$(uname -s)"
case "$OS" in
  Linux)  PLATFORM="linux" ;;
  Darwin) PLATFORM="darwin" ;;
  *)      die "Unsupported operating system: ${OS}. For Windows, use scripts/uninstall.ps1." ;;
esac

XDG_CONFIG_DIR="${XDG_CONFIG_HOME:-$HOME/.config}"
XDG_CACHE_DIR="${XDG_CACHE_HOME:-$HOME/.cache}"

if [ "$DRY_RUN" -eq 0 ] && [ "$ASSUME_YES" -eq 0 ]; then
  printf '\n'
  if [ "$KEEP_DATA" -eq 1 ]; then
    log "This will uninstall ${APP_NAME}, remove autostart entries and caches, and KEEP your activity data & .txt notes."
  else
    log "This will COMPLETELY uninstall ${APP_NAME}, including autostart entries, caches, settings, activity logs, and daily .txt notes."
    log "Tip: pass --keep-data if you want to preserve your notes and activity history."
  fi

  if [ -r /dev/tty ]; then
    printf 'Proceed with uninstall? [y/N]: ' >/dev/tty
    IFS= read -r REPLY </dev/tty || REPLY=""
    case "$REPLY" in
      y|Y|yes|YES) ;;
      *)
        log "Uninstall cancelled."
        exit 0
        ;;
    esac
  else
    die "Non-interactive shell detected. Re-run with --yes (or --keep-data --yes) to confirm."
  fi
fi

if [ "$PLATFORM" = "linux" ]; then
  log "Stopping running ${APP_NAME} processes (if any)..."
  if [ "$DRY_RUN" -eq 1 ]; then
    log "[dry-run] Would stop running PulseDesk processes"
  else
    pkill -f "/opt/PulseDesk/" >/dev/null 2>&1 || true
    pkill -x "${DEB_PACKAGE}" >/dev/null 2>&1 || true
    sleep 1
  fi

  if have_cmd dpkg && dpkg -s "$DEB_PACKAGE" >/dev/null 2>&1; then
    if [ "$DRY_RUN" -eq 1 ]; then
      log "[dry-run] Would purge Debian package: ${DEB_PACKAGE}"
    else
      log "Purging Debian package ${DEB_PACKAGE}..."
      if have_cmd apt-get; then
        run_as_root apt-get purge -y "$DEB_PACKAGE"
      else
        run_as_root dpkg --purge "$DEB_PACKAGE"
      fi
    fi
  else
    log "Debian package ${DEB_PACKAGE} is not currently installed via dpkg."
  fi

  # Clean any leftover system files
  remove_path "/opt/PulseDesk" 1
  remove_path "/usr/share/applications/${DEB_PACKAGE}.desktop" 1

  # Autostart entry created by electron/main.cjs
  remove_path "${XDG_CONFIG_DIR}/autostart/pulsedesk.desktop" 0

  # Caches
  remove_path "${XDG_CACHE_DIR}/PulseDesk" 0
  remove_path "${XDG_CACHE_DIR}/${DEB_PACKAGE}" 0

  # User data (activity-log.json, settings.json, notes/*.txt, wallpaper)
  if [ "$KEEP_DATA" -eq 0 ]; then
    remove_path "${XDG_CONFIG_DIR}/PulseDesk" 0
    remove_path "${XDG_CONFIG_DIR}/${DEB_PACKAGE}" 0
  else
    log "Preserving user data in ${XDG_CONFIG_DIR}/PulseDesk and ${XDG_CONFIG_DIR}/${DEB_PACKAGE} (--keep-data)."
  fi

  if [ "$DRY_RUN" -eq 0 ]; then
    if have_cmd update-desktop-database; then
      run_as_root update-desktop-database -q /usr/share/applications >/dev/null 2>&1 || true
    fi
    if have_cmd gtk-update-icon-cache; then
      run_as_root gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
    fi
  fi

  log "PulseDesk has been completely uninstalled from Linux."
else
  # macOS
  log "Stopping running ${APP_NAME} processes (if any)..."
  if [ "$DRY_RUN" -eq 1 ]; then
    log "[dry-run] Would quit ${APP_NAME} and remove login item"
  else
    osascript -e "tell application \"${APP_NAME}\" to quit" >/dev/null 2>&1 || true
    sleep 1
    pkill -x "$APP_NAME" >/dev/null 2>&1 || true
    osascript -e "tell application \"System Events\" to delete login item \"${APP_NAME}\"" >/dev/null 2>&1 || true
  fi

  # App bundles
  if [ -e "/Applications/${APP_NAME}.app" ]; then
    if [ -w "/Applications" ]; then
      remove_path "/Applications/${APP_NAME}.app" 0
    else
      remove_path "/Applications/${APP_NAME}.app" 1
    fi
  fi
  remove_path "${HOME}/Applications/${APP_NAME}.app" 0

  # Caches, preferences, saved state, logs
  remove_path "${HOME}/Library/Caches/PulseDesk" 0
  remove_path "${HOME}/Library/Caches/${DEB_PACKAGE}" 0
  remove_path "${HOME}/Library/Caches/${APP_ID}" 0
  remove_path "${HOME}/Library/Caches/${APP_ID}.ShipIt" 0
  remove_path "${HOME}/Library/Preferences/${APP_ID}.plist" 0
  remove_path "${HOME}/Library/Saved Application State/${APP_ID}.savedState" 0
  remove_path "${HOME}/Library/Logs/PulseDesk" 0
  remove_path "${HOME}/Library/Logs/${DEB_PACKAGE}" 0

  # User data
  if [ "$KEEP_DATA" -eq 0 ]; then
    remove_path "${HOME}/Library/Application Support/PulseDesk" 0
    remove_path "${HOME}/Library/Application Support/${DEB_PACKAGE}" 0
  else
    log "Preserving user data in ~/Library/Application Support/PulseDesk (--keep-data)."
  fi

  log "PulseDesk has been completely uninstalled from macOS."
fi

#!/usr/bin/env bash
# Develops the app against a floon on this computer, in the Android
# emulator, with Fast Refresh:
#
#   npm run dev      the relay, the emulator and Metro; the app opens on it
#   npm run floon    a floon of its own that phones reach through that relay
#
# The floon is built from the floon checkout next to this one (FLOON=… if
# it is elsewhere) and keeps its settings, projects and paired phones in
# .dev/, apart from the floon you work in: as the first window of its own
# it is the one phones reach.
set -euo pipefail

app=$(cd "$(dirname "$0")/.." && pwd)
floon=$(cd "${FLOON:-$app/../floon}" && pwd)
dev=$app/.dev
relay_port=8797
# 8081 is often taken by another project's Metro.
metro_port=${METRO_PORT:-8082}
avd=${AVD:-floon_pixel}
package=dev.floon.app

export ANDROID_HOME=${ANDROID_HOME:-$HOME/Android/Sdk}
if [[ -z ${JAVA_HOME:-} ]]; then
  JAVA_HOME=$(ls -d "$HOME"/.local/share/jdk/jdk-17* 2>/dev/null | head -n 1 || true)
  export JAVA_HOME
fi
export PATH=${JAVA_HOME:+$JAVA_HOME/bin:}$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH

mkdir -p "$dev"

listening() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }

start_relay() {
  if listening "$relay_port"; then
    echo "relay: already on port $relay_port"
    return
  fi
  echo "relay: building and starting on port $relay_port"
  cargo build --quiet --release --manifest-path "$floon/Cargo.toml" -p relay
  "$floon/target/release/floon-relay" --listen "127.0.0.1:$relay_port" >"$dev/relay.log" 2>&1 &
  relay_pid=$!
  trap 'kill $relay_pid 2>/dev/null' EXIT
}

start_emulator() {
  if [[ -n $(adb devices | sed 1d | grep -w device || true) ]]; then
    echo "emulator: a device is attached"
  else
    echo "emulator: starting $avd"
    # Its own session: it keeps running when this script ends.
    setsid emulator -avd "$avd" >"$dev/emulator.log" 2>&1 < /dev/null &
    adb wait-for-device
  fi
  until [[ $(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r') == 1 ]]; do sleep 1; done
  # Awake and unlocked, and kept awake: the screen otherwise goes dark.
  adb shell svc power stayon true
  adb shell input keyevent KEYCODE_WAKEUP
  adb shell wm dismiss-keyguard
  # The device reaches the relay on this computer as on its own.
  adb reverse "tcp:$relay_port" "tcp:$relay_port" >/dev/null
}

# Opens the app afresh once Metro listens: it loads its code from there.
open_app_when_metro_listens() {
  adb reverse "tcp:$metro_port" "tcp:$metro_port" >/dev/null
  (
    until listening "$metro_port"; do sleep 1; done
    adb shell am force-stop "$package"
    adb shell monkey -p "$package" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
  ) &
}

case ${1:-app} in
  app)
    start_relay
    start_emulator
    cd "$app"
    if adb shell pm path "$package" >/dev/null 2>&1; then
      # The development build is installed: Metro serves it.
      open_app_when_metro_listens
      npx expo start --port "$metro_port"
    else
      echo "app: building the development build, once (a few minutes)"
      npx expo run:android --port "$metro_port"
    fi
    ;;
  floon)
    mkdir -p "$dev/floon/config/floon" "$dev/floon/data" "$dev/floon/state"
    config=$dev/floon/config/floon/config.toml
    [[ -f $config ]] || printf '[remote]\nrelay = "ws://127.0.0.1:%s"\n' "$relay_port" >"$config"
    cd "$floon"
    XDG_CONFIG_HOME=$dev/floon/config XDG_DATA_HOME=$dev/floon/data XDG_STATE_HOME=$dev/floon/state \
      exec cargo run --release -p cli
    ;;
  *)
    echo "usage: $0 [app|floon]" >&2
    exit 2
    ;;
esac

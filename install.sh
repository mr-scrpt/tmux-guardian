#!/usr/bin/env bash

set -e

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
USER_SYSTEMD_DIR="$HOME/.config/systemd/user"
SERVICE_FILE="$USER_SYSTEMD_DIR/tmux.service"

echo "=> Installing Tmux Guardian Systemd Service..."

mkdir -p "$USER_SYSTEMD_DIR"

BUN_PATH=$(which bun)
if [ -z "$BUN_PATH" ]; then
    echo "Error: 'bun' explicitly required but not found in PATH."
    exit 1
fi
BUN_DIR=$(dirname "$BUN_PATH")

cat > "$SERVICE_FILE" << EOF
[Unit]
Description=Tmux Server Orchestrator (Guardian)
Documentation=man:tmux(1)
After=network.target local-fs.target

[Service]
Type=forking
Environment=DISPLAY=:0
Environment=PATH=/usr/local/bin:/usr/bin:/bin:$BUN_DIR
TimeoutStopSec=30
KillMode=control-group

# 1. Start server with detached technical session to keep systemd forking active
ExecStart=/usr/bin/tmux new-session -d -s systemd-init

# 2. Guardian restores user sessions
ExecStartPost=$BUN_PATH $DIR/src/cli/guardian.ts start

# Guardian forcefully saves prior to shutdown
ExecStop=$BUN_PATH $DIR/src/cli/guardian.ts stop

Restart=on-failure

[Install]
WantedBy=default.target
EOF

systemctl --user daemon-reload
systemctl --user enable --now tmux.service

echo "=> Tmux Guardian successfully installed and activated!"
echo "=> To test, run: systemctl --user status tmux.service"

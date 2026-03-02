#!/usr/bin/env bash

CURRENT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

# Register hooks for event-driven saving
tmux set-hook -g after-new-window "run-shell -b 'bun $CURRENT_DIR/src/cli/save-hook.ts window-opened'"
tmux set-hook -g pane-exited "run-shell -b 'bun $CURRENT_DIR/src/cli/save-hook.ts pane-closed'"
tmux set-hook -g after-select-layout "run-shell -b 'bun $CURRENT_DIR/src/cli/save-hook.ts layout-changed'"
tmux set-hook -g client-detached "run-shell -b 'bun $CURRENT_DIR/src/cli/save-hook.ts client-detached'"

# Register manual bindings
# Prefix + Ctrl-s to save manually
tmux bind-key C-s run-shell -b "bun $CURRENT_DIR/src/cli/save-hook.ts manual-save && tmux display-message 'Guardian: Session saved!'"

# Warn user if system is not set up
if ! systemctl --user is-enabled tmux.service >/dev/null 2>&1; then
    tmux display-message "Guardian: Run $CURRENT_DIR/install.sh to enable daemon!"
fi
# Prevent tmux from exiting when there are no active sessions
tmux set-option -g exit-empty off
tmux set-option -s exit-empty off

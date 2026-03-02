# Tmux Guardian 🛡️

**Tmux Guardian** is an enterprise-grade, event-driven session persistence engine for Tmux. It replaces the standard cron-based autosave mechanism with lightning-fast, atomic event hooks, ensuring you never lose a session pane or window state again—even during unexpected system crashes.

*Built to run alongside and fix the shortcomings of `tmux-resurrect` and `tmux-continuum`.*

---

## 🌟 Why do I need this?

Standard plugins like `tmux-continuum` perform an autosave every 15 minutes. This has several major problems:
1. **Data Loss:** If your computer crashes or reboots 14 minutes after the last save, you lose all your layout changes.
2. **Race Conditions:** Heavily concurrent writes or shutdown interrupts can lead to empty (0-byte) `resurrect` files.
3. **Ghost Sessions:** Systemd lifecycle hooks without proper lock mechanisms often corrupt save states.

**Guardian solves this by moving to an Event-Driven architecture:**
- Hooks into Tmux native events (`after-new-window`, `pane-exited`, etc.) to trigger saves *instantly*.
- Uses an internal debounce queue to coalesce multiple rapid events into a single, efficient disk write.
- Employs strict atomic I/O techniques (`temp file` -> `fsync` -> `rename`) with structural validation, completely eliminating 0-byte corruptions.
- Manages the `systemd` daemon natively, ensuring sessions are restored on boot and forcefully saved just milliseconds before the system shuts down.

---

## 📦 Prerequisites

1. **Bun**: The incredibly fast JS runtime. (Guardian is built with TypeScript and Bun).
   ```bash
   curl -fsSL https://bun.sh/install | bash
   ```
2. **tmux-resurrect**: Guardian generates the serialization files, but relies on `tmux-resurrect`'s robust restore scripts to rebuild the panes. Ensure you have it installed via TPM.

---

## 🚀 Installation 

### 1. Install via TPM (Tmux Plugin Manager)

Add the plugin to your `~/.tmux.conf`:

```tmux
# Ensure resurrect is loaded BEFORE Guardian
set -g @plugin 'tmux-plugins/tmux-resurrect'

# Add Guardian
set -g @plugin 'Hellkitchen/tmux-guardian'
```

Press `<prefix> + I` in Tmux to fetch the plugin.

### 2. Activate the Systemd Daemon (Linux only)

To achieve true "survive a hard reboot" persistence, Guardian orchestrates an OS-level background service.

Run the installer script provided in the plugin folder:
```bash
~/.config/tmux/plugins/tmux-guardian/install.sh
```

This will automatically create and enable the `tmux.service` user unit. Tmux will now start silently in the background when you log into your system, restoring your sessions instantly.

---

## ⚙️ Configuration

No configuration is strictly necessary! Guardian uses sane defaults:
- Auto-save is triggered instantly on window/pane creation, destruction, or layout changes.
- `<prefix> + Ctrl-s` can be used to trigger a manual save at any time.

---

## 🛠 Architecture

- **Domain:** Pure TS representation of Tmux state validation.
- **Application:** Debounce queues, Mutex file locking (`flock()`), Systemd lifecycle orchestrators.
- **Infrastructure:** `atomic-writer` ensures `fsync` before `rename` for absolute data integrity.

*Built for absolute peace of mind during heavy terminal sessions.*

/**
 * Structured Logger — Infrastructure Layer
 *
 * JSON-lines logging to stderr (for journald) and optional file.
 * Each entry: { timestamp, level, component, message, ...context }
 */

export type LogLevel = "DEBUG" | "INFO" | "WARN" | "ERROR";

interface LogEntry {
    timestamp: string;
    level: LogLevel;
    component: string;
    message: string;
    [key: string]: unknown;
}

const LEVEL_PRIORITY: Record<LogLevel, number> = {
    DEBUG: 0,
    INFO: 1,
    WARN: 2,
    ERROR: 3,
};

export interface Logger {
    debug(message: string, context?: Record<string, unknown>): void;
    info(message: string, context?: Record<string, unknown>): void;
    warn(message: string, context?: Record<string, unknown>): void;
    error(message: string, context?: Record<string, unknown>): void;
    child(subComponent: string): Logger;
}

export interface LoggerConfig {
    minLevel: LogLevel;
    logFile?: string;
}

const DEFAULT_CONFIG: LoggerConfig = {
    minLevel: (process.env["GUARDIAN_LOG_LEVEL"] as LogLevel) ?? "INFO",
    logFile: process.env["GUARDIAN_LOG_FILE"] ?? "/tmp/tmux-guardian.log",
};

function formatEntry(entry: LogEntry): string {
    return JSON.stringify(entry);
}

function shouldLog(level: LogLevel, minLevel: LogLevel): boolean {
    return LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[minLevel];
}

class LoggerImpl implements Logger {
    private readonly component: string;
    private readonly config: LoggerConfig;
    private readonly baseContext: Record<string, unknown>;

    constructor(
        component: string,
        config: LoggerConfig,
        baseContext: Record<string, unknown> = {},
    ) {
        this.component = component;
        this.config = config;
        this.baseContext = baseContext;
    }

    private log(
        level: LogLevel,
        message: string,
        context?: Record<string, unknown>,
    ): void {
        if (!shouldLog(level, this.config.minLevel)) return;

        const entry: LogEntry = {
            timestamp: new Date().toISOString(),
            level,
            component: this.component,
            message,
            ...this.baseContext,
            ...context,
        };

        const line = formatEntry(entry);

        // Write to stderr (journald picks this up)
        process.stderr.write(line + "\n");

        // Write to log file if configured
        if (this.config.logFile) {
            try {
                appendToLogFile(this.config.logFile, line + "\n");
            } catch {
                // Don't crash on log write failure
            }
        }
    }

    debug(message: string, context?: Record<string, unknown>): void {
        this.log("DEBUG", message, context);
    }

    info(message: string, context?: Record<string, unknown>): void {
        this.log("INFO", message, context);
    }

    warn(message: string, context?: Record<string, unknown>): void {
        this.log("WARN", message, context);
    }

    error(message: string, context?: Record<string, unknown>): void {
        this.log("ERROR", message, context);
    }

    child(subComponent: string): Logger {
        return new LoggerImpl(
            `${this.component}.${subComponent}`,
            this.config,
            { ...this.baseContext },
        );
    }
}

/**
 * Append a line to a log file (sync to avoid race conditions in logging).
 */
function appendToLogFile(filePath: string, content: string): void {
    const fs = require("fs");
    fs.appendFileSync(filePath, content);
}

/**
 * Create a new logger for a component.
 *
 * @example
 * const logger = createLogger("save-hook");
 * logger.info("Save triggered", { sessionCount: 3 });
 * // → {"timestamp":"...","level":"INFO","component":"save-hook","message":"Save triggered","sessionCount":3}
 */
export function createLogger(
    component: string,
    config?: Partial<LoggerConfig>,
): Logger {
    return new LoggerImpl(component, { ...DEFAULT_CONFIG, ...config });
}

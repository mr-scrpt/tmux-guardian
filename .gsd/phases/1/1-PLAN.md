---
phase: 1
plan: 1
wave: 1
---

# Plan 1.1: Project Setup & Infrastructure Primitives

## Objective
Инициализировать TypeScript/Bun проект и создать три фундаментальных инфраструктурных примитива, на которых строится вся система: structured logger, file-level lock (flock), atomic file writer.

## Context
- .gsd/SPEC.md
- .gsd/ROADMAP.md
- [implementation_plan.md](file:///home/mr/.gemini/antigravity/brain/a8960993-3d4f-43d8-9177-5e41a43eb964/implementation_plan.md)

## Tasks

<task type="auto">
  <name>Initialize Bun project and directory structure</name>
  <files>
    package.json
    tsconfig.json
    src/index.ts
    src/domain/ (directory)
    src/application/ (directory)
    src/infrastructure/ (directory)
    src/cli/ (directory)
  </files>
  <action>
    1. Run `bun init` in project root
    2. Configure tsconfig.json with strict mode, paths aliases (@domain, @application, @infrastructure, @cli)
    3. Create directory structure: src/{domain,application,infrastructure,cli}
    4. Create placeholder src/index.ts
    5. Add .gitignore (node_modules, dist, *.log)
  </action>
  <verify>
    bun run src/index.ts  # должен выполниться без ошибок
    ls src/{domain,application,infrastructure,cli}  # все директории существуют
  </verify>
  <done>Project builds and runs, directory structure matches architecture</done>
</task>

<task type="auto">
  <name>Implement structured logger</name>
  <files>src/infrastructure/logger.ts</files>
  <action>
    1. Create Logger class with levels: DEBUG, INFO, WARN, ERROR
    2. Output format: JSON lines to stderr (for journald) and optional file
    3. Each log entry: { timestamp, level, component, message, ...context }
    4. Factory function: createLogger(component: string) → Logger
    5. Support for child loggers with inherited context
    6. Avoid external dependencies — use Bun.write for file output
  </action>
  <verify>
    Создать тестовый скрипт, вызвать logger.info/warn/error, проверить JSON output в stderr
  </verify>
  <done>Logger produces valid JSON lines with timestamp, level, component, message fields</done>
</task>

<task type="auto">
  <name>Implement flock-based mutex and atomic file writer</name>
  <files>
    src/infrastructure/file-lock.ts
    src/infrastructure/atomic-writer.ts
  </files>
  <action>
    **file-lock.ts:**
    1. Use `Bun.file()` + `flock` via child_process `flock` command wrapper
       OR use `fs.open()` + native flock via bun:ffi
       Prefer simplest reliable approach: shell `flock` command is bullet-proof
    2. API: `withLock(lockPath, fn)` — exclusive lock, auto-release
    3. API: `tryLock(lockPath)` → boolean — non-blocking attempt
    4. Lock auto-releases on process exit (kernel guarantee)
    5. Configurable timeout for blocking lock

    **atomic-writer.ts:**
    1. API: `atomicWrite(targetPath, content)` → Promise<void>
    2. Steps: write to `${targetPath}.tmp.${pid}` → fsync → rename → done
    3. Temp file in same directory as target (same filesystem for atomic rename)
    4. Cleanup temp file on error
    5. Use Bun.write() with fsync option if available, or manual fd.sync()
  </action>
  <verify>
    1. Lock test: запустить два процесса, оба пытаются взять lock — только один должен получить
    2. Atomic write test: записать файл, проверить содержимое
    3. Race test: запустить atomic write и kill -9 процесс — целевой файл либо старый, либо новый, не partial
  </verify>
  <done>
    - flock serializes concurrent access (verified with 2 processes)
    - atomicWrite never leaves partial files (verified with kill test)
  </done>
</task>

## Success Criteria
- [ ] `bun run src/index.ts` executes without errors
- [ ] Logger outputs valid JSON to stderr
- [ ] flock correctly serializes concurrent access
- [ ] atomicWrite never produces partial files even under kill -9

---
phase: 5
plan: 2
wave: 2
---

# Plan 5.2: End-to-End Systemd Verification

## Objective
Провести финальную интеграционную проверку всей системы от начала до конца (включая CLI для создания сессий, hook-триггеры, systemd-юнит сохранения и восстановления).

## Context
- .gsd/SPEC.md
- service/tmux.service
- bin/tdev
- bin/tconf

## Tasks

<task type="auto">
  <name>Integration Manual Verification</name>
  <files>
    none
  </files>
  <action>
    Провести E2E сценарии, имитирующие поведение пользователя:
    1. Очистить сессии: `tmux kill-server`
    2. Убедиться, что сервис убит: `systemctl --user stop tmux`
    3. Запустить чисто: `systemctl --user start tmux`
    4. Создать сессии: запустить `./bin/tdev dummy` и `./bin/tconf`
    5. Проверить хуки: создать новое произвольное окно (tmux new-window), подождать 1-2 сек. проверить появление нового файла в `~/.local/share/tmux/resurrect/`.
    6. Тест восстановления: убить сервер через systemd `systemctl --user restart tmux`.
    7. ФИНАЛЬНАЯ ПРОВЕРКА: Проверить, что `dummy` и `config` присутствуют после рестарта с помощью `tmux ls`.
    ВНИМАНИЕ: Оформлять проверки можно прямо из TS скрипта, который дергает shell, либо пошагово в консоли. Проще написать короткий CLI-check скрипт в `test.sh` или TS файле и запустить его.
  </action>
  <verify>
    Проверить логи `journalctl --user -u tmux --since "-5m" --no-pager` если скрипт завершается успешно.
  </verify>
  <done>
    `systemctl restart` корректно глушит активные сессии с предварительным fsync и поднимает их обратно в исходное состояние.
  </done>
</task>

<task type="auto">
  <name>Declare Validation Complete</name>
  <files>
    .gsd/VERIFICATION.md
  </files>
  <action>
    Написать финальный отчет `VERIFICATION.md` со списком успеха SPEC критериев. Очистить тестовые файлы (если они создавались для E2E как временные `test.sh`).
  </action>
  <verify>
    Просмотреть `.gsd/VERIFICATION.md` на предмет проставленных галочек 5 фазы.
  </verify>
  <done>
    Все Success Criteria из SPEC.md выполнены.
  </done>
</task>

## Success Criteria
- [ ] `./bin/tdev dummy` и `./bin/tconf` были сохранены в resurrect dump.
- [ ] `systemctl restart tmux` успешно восстановил `dummy` и `config`.

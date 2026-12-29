# Release Notes

## 27.0.0 — 2026-12-29

### Breaking changes

- Rename the MariaDB settings to `MYSQL_HOST`, `MYSQL_USER`, and `MYSQL_SSL`.
- Update environment files and Compose settings before upgrading.

### Changed

- Update shared dependencies to 27.0.0.
- Support private MariaDB certificate authorities with `MYSQL_TLS_CA_FILE`.
- Keep dashboard live streams responsive when clients read slowly, and reconnect the CLI after transient failures.
- Correct dashboard history paging and filtered live stream progress.
- Separate dashboard cookie handling, syslog parsing, and CLI help into focused modules.
- Document CLI commands and exit codes.

## 24.0.0 — 2026-12-21

### Changed

- Update shared dependencies to 24.0.0.
- Require HTTPS for remote EliD callbacks.

## 21.0.0 — 2026-12-19

### Changed

- Update shared dependencies to 21.0.0.

## 20.1.0 — 2026-12-16

### Changed

- Update shared dependencies to 20.1.0.

## 19.2.0 — 2026-12-16

### Changed

- Update shared dependencies and scope the test harness overrides.

## 19.0.0 — 2026-12-16

### Added

- Collect TCP and UDP syslog messages with support for octet-counted TCP frames.
- Store parsed messages in daily MariaDB tables.
- Bound database writes by encoded bytes and continue after rejected rows.
- Redact known credentials before storage with `@eliware/common`.
- Provide a responsive EliD dashboard with live messages and earlier records.
- Add severity colors, filters, a timeline, JSON details, and export controls.
- Provide `syslog-cli` for read-only history and live messages.
- Color CLI timestamps by severity in terminal output.
- Support bearer tokens for API and CLI access.
- Provide health and readiness routes for the server, database, and collector.
- Support verified TLS for MariaDB connections.
- Include a browser build, app metadata, and public asset caching.
- Provide Docker and Compose configuration.

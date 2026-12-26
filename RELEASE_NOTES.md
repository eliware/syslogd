# Release Notes

## 26.0.0 — 2026-12-26

### Breaking changes

- Replace `MYSQL_HOSTNAME`, `MYSQL_USERNAME`, and `MYSQL_TLS` with `MYSQL_HOST`, `MYSQL_USER`, and `MYSQL_SSL`.
- Update environment files and Compose settings before upgrading.

### Changed

- Update shared dependencies to 26.0.0.
- Support private MariaDB certificate authorities with `MYSQL_TLS_CA_FILE` and `MYSQL_SSL=true`.
- Keep dashboard live streams responsive when clients read slowly, and reconnect the CLI after transient failures.
- Correct dashboard history paging and skip nonmatching records during filtered live streams.

## 24.0.0 — 2026-12-21

### Changed

- Update shared dependencies to 24.0.0.
- Require HTTPS for remote elid callbacks.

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
- Provide a responsive elid dashboard with live messages and earlier records.
- Add severity colors, filters, a timeline, JSON details, and export controls.
- Provide `syslog-cli` for read-only history and live messages.
- Color CLI timestamps by severity in terminal output.
- Support bearer tokens for API and CLI access.
- Provide health and readiness routes for the server, database, and collector.
- Support verified TLS for MariaDB connections.
- Include a browser build, app metadata, and public asset caching.
- Provide Docker and Compose configuration.

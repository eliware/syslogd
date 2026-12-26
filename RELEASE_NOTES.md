# Release Notes

## 26.0.0 — 2026-12-26

### Breaking changes

- Rename `MYSQL_HOSTNAME`, `MYSQL_USERNAME`, and `MYSQL_TLS` to `MYSQL_HOST`, `MYSQL_USER`, and `MYSQL_SSL`.
- Update environment and Compose settings before upgrading.

### Changed

- Update shared dependencies to 26.0.0.
- Remove the development deployment target and send notifications for push and version tag events.
- Confirm that no Windows support claims or Windows-specific tests remain.
- Pause live log writes when the response buffer fills, and reconnect the CLI after transient stream failures.
- Use lowercase eliware and elid project names in reader-facing text.
- Add `MYSQL_TLS_CA_FILE` for databases that use a private certificate authority.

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

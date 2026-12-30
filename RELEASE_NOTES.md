# Release Notes

## 27.0.1 — 2026-12-30

### Changed

- Clients can receive live messages before storage. A live event does not confirm a database write.
- Send redacted messages directly to the dashboard and `syslog-cli logs --follow` without periodic database queries.
- Use Snowflake IDs from `@eliware/common` for live messages and stored records.
- Run one collector for each database. The collector reads the latest stored ID before it opens the syslog ports.
- Describe the token, default URL, and `unknown` severity in `syslog-cli --help`.
- Record receipt time before the database write.
- Limit each live queue to 256 messages and continue from the last event ID.
- Update the lockfile to use `electron-to-chromium` 1.5.516, `json-schema-traverse` 1.1.0 and `minimatch` 11.0.31.
- Separate collector IDs, queue writes, logout, CLI filters, output options and stream retries into focused modules.
- Add tests for stream recovery, duplicate writes, clock changes, CLI behavior and logout.
- Document database TLS options, Compose ports, CLI filters and recovery steps.

### Fixed

- Keep the same ID and receipt time on write retries. Check the stored line after a duplicate key error.
- Use the latest stored ID at startup to keep new IDs in order after clock changes.

### Migration

- Keep the existing tables, configuration and authentication rules. No schema migration applies.
- Keep IDs as decimal strings. Some IDs are larger than `Number.MAX_SAFE_INTEGER`.
- For version changes, follow the [upgrade and rollback guide](docs/web-application.md#upgrade-and-rollback).

## 27.0.0 — 2026-12-29

### Breaking changes

- Before you upgrade, replace `MYSQL_HOSTNAME` with `MYSQL_HOST` in environment files and Compose settings.
- Replace `MYSQL_USERNAME` with `MYSQL_USER`.
- Replace `MYSQL_TLS` with `MYSQL_SSL`.

### Changed

- Support private MariaDB certificate authorities with `MYSQL_TLS_CA_FILE` and `MYSQL_SSL=true`.
- Pause live writes when clients read slowly and release listeners when clients disconnect.
- Reconnect the CLI after temporary failures from the last event it printed.
- Stop CLI retries when authentication fails.
- Use the query cursor when the client sends an invalid `Last-Event-ID`.
- Start live streams at the latest stored record when history has no matches.
- Update the app name to `eliware syslog`.
- Document CLI commands, filters, exit codes, dashboard access, API cursors and asset routes.

- Update shared dependencies to 27.0.0 and webpack to 5.114.5.
- Remove automatic development deployment on push and keep tag deployments empty.
- Separate cookie handling, cursor validation, certificate loading, message parsing, CLI filters and help into modules.
- Expand regression tests and combine API response cases.
- Update project directives and CLI guidance.

### Fixed

- Preserve concurrent matches during filtered history reads and live polls across daily tables.
- Show a previous page only when older matches exist.
- Keep all matches across full live pages and skip records that do not match the filters.
- Ignore invalid saved searches so the dashboard can start.
- Parse classic syslog headers with and without process IDs.
- Release listener resources when a listener cannot open its port.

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

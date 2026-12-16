# Release Notes

## 19.0.0 — 2026-12-13

### Added

- Add `syslog-cli` for read-only access to log history and live messages.

- Redact credentials before storage and separate new daily tables from older data.
- Add severity colors, filters, a timeline, JSON details, and export controls.

- Add an EliD dashboard with live logs, history, and responsive layouts.

- Add octet-counted TCP messages and a button for earlier dashboard records.
- Allow only the configured EliD subject to view logs.
- Add verified TLS support for remote database connections.
- Add a Fastify server with validated configuration and health and readiness routes.
- Add a documented API example with request and response validation.
- Add a browser asset build, install metadata, offline support, and preview images.
- Add Docker and Compose files that use port 1090 by default.
- Add repository guidance, focused tests, and Eliware Test 19.0.0 validation.

### Changed

- Run the TCP and UDP syslog collector alongside the web server.
- Require a database connection and active collector listeners for readiness.
- Add the MariaDB schema and daily table creation.

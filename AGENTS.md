# AGENTS.md

## Project

The syslogd application collects, redacts, stores and streams syslog messages.

## Scope and boundaries

Keep requirements in their authoritative specifications.

## Layout

Use README.md and specs/README.md to find maintained files.

## Development

Give each source and test module one cohesive purpose.

## Validation

Use Node.js 26 or later and native ESM for maintained JavaScript modules.
Run npm test for aggregate validation.
Run npm run lint for lint checks.
Run npm run audit for dependency checks.
Run npm run format to format files.
Run npm run format:check to check formatting.

## Security

Keep credentials, secret values, private data, and runtime state out of Git.

## Changes

Update user documentation and RELEASE_NOTES.md when user-visible behavior changes.

## Application

Run focused tests first during development.
Run one test file with `npm test -- tests/path/to/example.test.mjs`.
Run multiple test files with `npm test -- tests/path/to/first.test.mjs tests/path/to/second.test.mjs`.
Prevent repeated full-suite runs during development.
Run the full `npm test` suite for final validation before a commit.

## Database

Mock database calls in unit tests.
For integration tests, use a disposable local database with synthetic records.
Run `eliware/galera-server` in standalone mode.
After each run, remove the test database.

## CLI

Run `npm run syslog-cli -- --help` to read command help.
Run `npm run syslog-cli -- --version` to check the package version.

## Web

Keep route, asset, build, and deployment guidance aligned with maintained code and workflows.

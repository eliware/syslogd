# [![eliware.org](https://eliware.org/logos/brand.png)](https://discord.gg/M6aTR9eTwN)

## @eliware/syslogd [![License](https://img.shields.io/github/license/eliware/syslogd)](https://github.com/eliware/syslogd/blob/main/LICENSE) [![CI](https://github.com/eliware/syslogd/actions/workflows/ci.yaml/badge.svg)](https://github.com/eliware/syslogd/actions/workflows/ci.yaml)

Collects raw syslog messages through TCP and UDP and stores them in daily MySQL tables for system administrators.

## Table of Contents

- [Features](#features)
- [Requirements](#requirements)
- [Setup](#setup)
- [Usage](#usage)
- [Development](#development)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)
- [Security](#security)
- [Configuration](#configuration)
- [Commands](#commands)
- [Exit codes](#exit-codes)
- [Routes](#routes)
- [Assets](#assets)
- [Development server](#development-server)
- [Build](#build)
- [Deployment](#deployment)
- [Support](#support)
- [Links](#links)
- [License](#license)

## Features

Run the syslogd web application on port `1090`.
The collector receives TCP and UDP messages on port `514` by default.
It masks known credentials before it stores messages in daily MariaDB tables.
The authenticated dashboard shows recent messages and follows new messages live. Open the root page and sign in with the allowed elid account.
Read the [web application guide](docs/README.md) for setup and operation details.

## Requirements

Use Node.js 26 or later. Use npm to install dependencies and run repository commands.

## Setup

Run `npm ci` from the repository root.

## Usage

Follow the [web application guide](docs/README.md) to configure, build, and run the app. Read [release notes](RELEASE_NOTES.md) for version history.

For CLI access, set the same `SYSLOGD_API_TOKEN` on the server and client. See the [CLI guide](docs/web-application.md#cli).

## Development

Read [AGENTS.md](AGENTS.md) and [the specifications index](specs/README.md) before changing files. Keep server code in `src/backend/` and browser code in `src/frontend/`.

## Testing

Run `npm test` for aggregate validation. Pass test file paths to run focused tests. See the [web application guide](docs/web-application.md#validate-changes) for validation commands.

## Troubleshooting

Check the [web application guide](docs/web-application.md#troubleshooting) for server, API, offline, browser, and container problems.

## Security

Keep credentials, private data, and runtime state out of Git. Store secret values in an approved secret store.
Configure elid before you expose the dashboard. The dashboard restricts access to the configured subject.

## Configuration

Set `PORT` to set the server port. It defaults to `1090` and accepts integers from `1` through `65535`. Set `LOG_LEVEL` to control application log output. It defaults to `info` and accepts `error`, `warn`, `info`, `http`, `verbose`, `debug`, or `silly`. Startup rejects an invalid `PORT` value before it opens a connection. Startup rejects other `LOG_LEVEL` values.

Set `SYSLOG_PORT` to change the collector port.
Set `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, and `MYSQL_DATABASE` for your MariaDB server.

Set `MYSQL_SSL=true` to verify the database certificate and hostname.
The only valid values for `MYSQL_SSL` are `true` and `false`. The default is `false`.
If the database uses a private certificate authority, set `MYSQL_TLS_CA_FILE` to its certificate file.
`MYSQL_TLS_CA_FILE` requires `MYSQL_SSL=true`.

See the [configuration guide](docs/web-application.md#configuration) for details.
Initialize the database with `schema.sql` before starting the app.

## Commands

Run `npm run syslog-cli -- logs` to read stored messages.
Run `npm run syslog-cli -- logs --follow` to keep reading the live stream.
Run `npm run syslog-cli -- --help` to read command help.

## Exit codes

The `syslog-cli` command returns code `0` when it finishes without an error.
It returns code `1` when the token is missing or the log API request fails.
It returns code `2` when the command receives invalid arguments.

## Routes

See the [web application guide](docs/web-application.md#dashboard) for dashboard access and routes.

## Assets

Store source assets in `public/`. See the [web application guide](docs/web-application.md#routes-and-api-example) for served asset paths.

## Development server

After the build, run `node bin/syslogd.mjs`. Open `http://localhost:1090/`.

## Build

Run `npm run build` to create the browser bundles in `dist/`.

## Deployment

Build the local container with `docker compose up --build -d`. The application listens on port `1090`.
Use your host firewall and network rules to limit access when required.

## Support

For help, questions, or to chat with the author and community, visit:

[![Discord](https://eliware.org/logos/discord_96.png)](https://discord.gg/M6aTR9eTwN)[![eliware.org](https://eliware.org/logos/eliware_96.png)](https://discord.gg/M6aTR9eTwN)

**[eliware.org on Discord](https://discord.gg/M6aTR9eTwN)**

## Links

- [Home Page](https://eliware.org)
- [GitHub Org](https://github.com/eliware)
- [GitHub Repo](https://github.com/eliware/syslogd)
- [Bug Reports](https://github.com/eliware/syslogd/issues)
- [Discord](https://discord.gg/M6aTR9eTwN)

## License

[MIT © eliware](LICENSE)

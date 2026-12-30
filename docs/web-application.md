# Web application guide

This guide explains how to install, configure, run, and test the syslogd web application.

## Contents

- [Get started](#get-started)
- [Configuration](#configuration)
- [CLI](#cli)
- [Dashboard](#dashboard)
- [Routes and API example](#routes-and-api-example)
- [Browser app and offline behavior](#browser-app-and-offline-behavior)
- [Browser validation](#browser-validation)
- [Container](#container)
- [Upgrade and rollback](#upgrade-and-rollback)
- [Project layout](#project-layout)
- [Validate changes](#validate-changes)
- [Troubleshooting](#troubleshooting)

## Get started

Install Node.js 26 or later. Install Docker only when you plan to run the container.

Before startup, [configure MariaDB](#configuration).
For browser access, [configure elid](#dashboard).
For CLI access, [configure the token](#cli).

Run these commands from the repository root.

```sh
npm ci
npm run build
node bin/syslogd.mjs
```

Open `http://localhost:1090/` to view the app. The server listens on port `1090` by default.

## Configuration

The server reads optional values from the process environment and the `.env` file.
Copy `.env.example` to `.env`, then uncomment or edit its values.

| Name        | Required | Default | Accepted values                                                  |
| ----------- | -------- | ------- | ---------------------------------------------------------------- |
| `PORT`      | No       | `1090`  | An integer from `1` through `65535`.                             |
| `LOG_LEVEL` | No       | `info`  | `error`, `warn`, `info`, `http`, `verbose`, `debug`, or `silly`. |

| Name                   | Required | Default     | Purpose                                                        |
| ---------------------- | -------- | ----------- | -------------------------------------------------------------- |
| `SYSLOG_PORT`          | No       | `514`       | TCP and UDP collector port, from 1 through 65535.              |
| `MYSQL_HOST`           | No       | `localhost` | MariaDB server address.                                        |
| `MYSQL_PORT`           | No       | `3306`      | MariaDB server port, from 1 through 65535.                     |
| `MYSQL_USER`           | No       | `syslog`    | MariaDB account name.                                          |
| `MYSQL_PASSWORD`       | No       | Empty       | MariaDB account password.                                      |
| `MYSQL_DATABASE`       | No       | `syslog`    | Database name.                                                 |
| `MYSQL_SSL`            | No       | `false`     | Accepts `true` or `false`. Verifies the certificate when true. |
| `MYSQL_TLS_CA_FILE`    | No       | Empty       | Optional CA file path. Requires `MYSQL_SSL=true`.              |
| `SYSLOGD_API_TOKEN`    | No       | Empty       | The CLI requires this token to read all logs.                  |
| `ELID_ISSUER`          | No       | Empty       | elid issuer URL for dashboard sign-in.                         |
| `ELID_CLIENT_ID`       | No       | Empty       | elid client ID for dashboard sign-in.                          |
| `ELID_CLIENT_SECRET`   | No       | Empty       | elid client secret for dashboard sign-in.                      |
| `ELID_REDIRECT_URI`    | No       | Empty       | Callback URL for dashboard sign-in.                            |
| `ELID_ALLOWED_SUBJECT` | No       | Empty       | elid subject with dashboard access.                            |

All settings in this table are optional for startup. Dashboard sign-in requires all five `ELID_` settings.

Use an account with `CREATE`, `INSERT`, and `SELECT` privileges on the database.
Set `MYSQL_SSL=true` to verify the database certificate and hostname.
Set `MYSQL_TLS_CA_FILE` when the database uses a private certificate authority.
For Docker Compose, provide the CA file inside the container and set `MYSQL_TLS_CA_FILE` to its container path.

Run `mariadb < schema.sql` with an administrative account to create the default database.
If you use a different database name, create that database before startup.
Set `MYSQL_PASSWORD` to the account password when the account requires one.

Run one collector for each database.
At startup, the collector reads the latest stored ID before it opens the syslog ports.
It assigns each message a Snowflake ID and sends redacted matches directly to live readers.
The dashboard and `syslog-cli logs --follow` receive messages before the database confirms storage.
See the [log API guide](log-api.md#follow-messages) for recovery limits.

The collector buffers messages and writes batches to tables named `syslog_v2_YYYYMMDD`.
The app uses its local date to select the table.
The collector retries failed writes and limits its queue to 10,000 messages.
The collector drops messages if the queue is full or the message has more than 65,535 bytes.
The writer limits each batch by the database packet limit and the number of encoded bytes.
If the database rejects an individual row, the collector logs the error and continues with later rows.

TCP accepts newline-delimited messages and octet-counted frames.
An octet-counted frame starts with its byte length and the byte `0x20`.
The collector discards oversized TCP frames without storing their contents.

The collector uses `@eliware/common` to redact known credentials before it queues each message.
It stores only the result, with parsed fields.

Each daily table uses the Snowflake ID as its primary key.
Each retry uses the same table, ID, receipt time, and redacted line.
After a duplicate key error, the writer checks the stored line before it accepts the first record in the batch.
Pattern matching can miss secrets. Give access only to trusted operators.

The dashboard omits older tables named `syslog_YYYYMMDD` because they can contain credentials.
The collector keeps existing tables.

The `/health` route confirms that the web server accepts requests.
The `/ready` route returns HTTP 503 if the database or a collector listener is unavailable.
The route checks the database connection and creates the current daily table when needed.

The server rejects an invalid `PORT` value before it opens a connection.
The server rejects an unsupported `LOG_LEVEL` value before it opens a connection.
The `LOG_LEVEL` value sets the minimum level for application log messages.
The readiness route returns HTTP 503 until the server starts listening.

The package version, repository URLs, and release tags are metadata or deployment settings.
They do not change the runtime server configuration.

## CLI

Set `SYSLOGD_API_TOKEN` on the server and client to the same long random value.
If the server has no token, only browser sessions can read logs.
Keep the token private. The token grants read access to all dashboard logs.
The browser requires elid.

Set `SYSLOGD_API_URL` to the server URL. The default is `http://127.0.0.1:1090`.
Use HTTPS for remote servers.
The CLI reads the repository `.env` file when it exists.
If the repository lacks `.env`, the CLI reads `/eliware/syslogd/.env`.
Set `SYSLOGD_ENV_PATH` to select a different file.

Run `npm link` from the repository to install the command.
Run `syslog-cli logs [options]` after installation.
To use npm, run `npm run syslog-cli -- logs [options]`.
The `--` delimiter tells npm to pass the remaining arguments to the CLI.
Omit the delimiter when you run `syslog-cli` directly.

```sh
syslog-cli logs --limit 500 --severity error,critical --since 1h
syslog-cli logs --host gateway --app web --follow
syslog-cli logs --search timeout --json
syslog-cli --help
```

The CLI writes results to standard output and errors to standard error.
The CLI returns code 0 on success.
The CLI prints the latest 100 matching messages in chronological order by default.

Use `--limit` to request 1 to 10000 records.
Use `--since` with an integer from 1 through 999999 and `m`, `h`, or `d` for minutes, hours, or days.

Use `--severity` with comma-separated names or codes from 0 through 7.
The codes match `emergency`, `alert`, `critical`, `error`, `warning`, `notice`, `info`, and `debug` in that order.
Use `unknown` for messages without a recognized severity.
Use `--facility` with a code from 0 through 23.
Use `--transport` with `tcp` or `udp`.

Use `--host`, `--source`, and `--app` to match the hostname, sender address, and application.
Use `--search` to require text in the stored line.
Use `--exclude` to omit lines that contain the supplied text.

Terminal output colors the timestamp by severity using the dashboard palette.
Set `NO_COLOR` to disable colors.
Piped output and JSON output use plain text.

Use `--json` for one JSON object on each line.
Use `--follow` to receive live messages after the initial results.

The command reconnects after transient stream failures.
It waits a maximum of 30 seconds between attempts.
It starts after the last event that it printed.

Authentication errors stop the command and return code 1.
Invalid arguments return code 2.
The [log API guide](log-api.md) describes the HTTP routes and filters.

## Dashboard

The dashboard requires an elid confidential client with the `openid` and `profile` scopes.
Set the client callback to a public URL, such as `https://syslogd.example.com/auth/callback`.
Set `ELID_ISSUER` to the issuer URL.
Set `ELID_CLIENT_ID` and `ELID_CLIENT_SECRET` to the registered client credentials.
Set `ELID_REDIRECT_URI` to an HTTPS callback URL. HTTP is allowed only for localhost and 127.0.0.1.

Set `ELID_ALLOWED_SUBJECT` to the verified elid subject that may view logs.
Keep these values in the server environment or an ignored `.env` file.

The dashboard redirects visitors to elid when they have no session.
After sign-in, it displays the latest 100 messages and scrolls to the newest message.
The live stream appends new messages and follows them when the reader is near the newest message.
Scroll to the top to load the previous 100 messages.
If grouped records prevent scrolling, select **Load earlier messages**.
Use **Jump to latest** to return to the newest messages.

Use the filters to select severity, host, application, source, `facility`, transport, text, and receipt time.
The chart and JSON export cover loaded records. Select a time interval on the chart to narrow the results.
Select a message for formatted JSON or the stored line. Select a field to copy its value.

The browser stores saved filters locally. The dashboard ignores invalid entries and retains valid searches. Do not save sensitive terms.
Pause the stream to inspect history. Continue to retrieve later records.

Sessions live in server memory and expire after at most one hour.
Stopping the server ends active sessions.
Run one app instance unless you add a shared session store.
The app does not cache dashboard pages or log responses in the browser worker.

## Routes and API example

The server serves the app page, built browser files, public assets, API example, and status routes.

| Method | Path                               | Result                                                   |
| ------ | ---------------------------------- | -------------------------------------------------------- |
| `GET`  | `/`                                | Serves the dashboard after sign-in.                      |
| `GET`  | `/auth/login`                      | Starts elid sign-in.                                     |
| `GET`  | `/auth/callback`                   | Verifies the elid response.                              |
| `POST` | `/auth/logout`                     | Ends the local session.                                  |
| `GET`  | `/api/logs`                        | Returns a page of logs.                                  |
| `GET`  | `/api/logs/live`                   | Streams new logs using server sent events.               |
| `GET`  | `/client.js`                       | Serves `dist/client.js`.                                 |
| `GET`  | `/bootstrap.min.css`               | Serves `dist/bootstrap.min.css`.                         |
| `GET`  | `/styles.css`                      | Serves `public/styles.css`.                              |
| `GET`  | `/service-worker.js`               | Serves `dist/service-worker.js`.                         |
| `GET`  | `/manifest.webmanifest`            | Serves app install metadata.                             |
| `GET`  | `/icons/template.svg`              | Serves the general app icon.                             |
| `GET`  | `/icons/template-maskable.svg`     | Serves the scalable maskable icon.                       |
| `GET`  | `/icons/template-192.png`          | Serves the 192 by 192 pixel icon.                        |
| `GET`  | `/icons/template-512.png`          | Serves the 512 by 512 pixel icon.                        |
| `GET`  | `/icons/template-maskable-512.png` | Serves the 512 by 512 pixel maskable icon.               |
| `GET`  | `/screenshots/syslogd-desktop.png` | Serves the desktop preview.                              |
| `GET`  | `/screenshots/syslogd-mobile.png`  | Serves the mobile preview.                               |
| `GET`  | `/health`                          | Returns HTTP 503 during startup, then `{"status":"ok"}`. |
| `GET`  | `/ready`                           | Returns HTTP 200 after the database and listener checks. |
| `POST` | `/api/examples/:exampleId`         | Validates and returns an API example.                    |

Unsupported methods on page and asset routes return HTTP 405.
Unknown paths return HTTP 404.
`/health` confirms that the web server responds. `/ready` returns HTTP 503 when a dependency is unavailable.

The API example accepts a lowercase letter, digit, or hyphen in `exampleId`.
The ID must contain between 1 and 40 characters.
The JSON body requires `name` with 1 to 80 characters.

The optional `description` field accepts a maximum of 280 characters.
The optional `source` query value accepts 1 to 40 characters.
The route rejects unlisted fields and returns HTTP 400 for invalid input.
The route does not save data.

Send a valid request with curl:

```sh
curl -X POST 'http://localhost:1090/api/examples/example-123?source=template' \
  -H 'content-type: application/json' \
  -d '{"name":"Example item","description":"A sample API contract."}'
```

The server returns this JSON response:

```json
{
  "id": "example-123",
  "name": "Example item",
  "description": "A sample API contract.",
  "source": "template"
}
```

## Browser app and offline behavior

The manifest describes the app name, start path, window mode, colors, icons, and preview images.
The browser worker caches public assets and preview images.
The worker does not cache the dashboard, API, health, or readiness routes.
The worker removes only obsolete caches that use its `syslogd-shell-` prefix.
The dashboard requires a network connection.

Run `npm run browser:dashboard` to check mobile scrolling, history, and live updates.
The browser check uses a loopback fixture with synthetic logs.

## Browser validation

Install Chrome for Puppeteer once:

```sh
npm run puppeteer
```

Run these commands with the local fixture.

```sh
npm run screenshots
npm run lighthouse
```

The screenshot command saves one full-page image to `artifacts/home.png` by default.
Set `WEB_URL` to change the server address.
Set `SCREENSHOT_PATH` to select a screenshot output file.

The Lighthouse command writes its report to `artifacts/lighthouse.json`.
It checks performance, best practices, SEO, and accessibility.
Puppeteer then checks the manifest, install icons, preview images, worker control, and private page caching.
The Puppeteer audit passes when each browser check passes. Lighthouse records category scores in its report.

The screenshot and browser checks use a local fixture by default.
Set `WEB_URL` only when the target supports an authenticated browser session.
These browser checks run outside `npm test` and CI.

## Container

Build and start the container with Docker Compose:

```sh
docker compose up --build -d
```

Open `http://localhost:1090/` to view the app.
Compose publishes port `1090` on `0.0.0.0`, so the container listens on all host network interfaces.
Compose also publishes TCP and UDP on all interfaces at `SYSLOG_PORT` (default `514`).
Compose defaults to `mysql` for `MYSQL_HOST`. Set the address of your database before startup.

The Docker image exposes container port `1090`.
Use your host firewall and network rules to limit access when required.
Compose checks both `/health` and `/ready` every 30 seconds.
Stop the container with `docker compose down`.

You can also build an image with `docker build -t syslogd .`.
The image uses Node.js 26 and runs the server as the unprivileged `node` user.
Both container stages use the `ghcr.io/eliware/centos10-node26` base image.

## Upgrade and rollback

Version 27.0.1 uses the same daily tables, configuration names, authentication rules and cursor format as 27.0.0.
Existing rows keep their IDs. New rows use Snowflake IDs in the existing unsigned integer column.
Keep IDs as strings in clients. Some IDs are larger than `Number.MAX_SAFE_INTEGER`.
No schema migration applies.

Before you change versions, save the current application and configuration in a protected location.
Pause senders that can queue messages. The collector cannot accept messages while it is offline.
Stop the current instance with Ctrl+C or `docker compose stop web`.
The collector tries to write pending records before it closes the database connection.
If shutdown fails, check the logs for write failures.

Install the target version with the [startup steps](#get-started) or [container steps](#container).
Run only one collector for the database.
Check that `/health` and `/ready` return HTTP 200.
Sign in again and start `syslog-cli logs --follow`.
Send a synthetic message through each transport. Check the live stream and stored history before you enable regular traffic.

If validation fails, stop the new instance.
Restore the 27.0.0 application and its saved configuration.
Keep the existing tables and their automatic ID counters.
Start 27.0.0 and repeat the health and message checks.
Version 27.0.0 assigns IDs through the database and polls for live updates.
After rollback, read history again to get a cursor for stored messages.

## Project layout

The entrypoint is `bin/syslogd.mjs`.
Server code lives in `src/backend/`, and browser code lives in `src/frontend/`.
Public assets live in `public/`, and tests live in `tests/`.
Build browser assets with `npm run build` before you start the app.
Read [AGENTS.md](../AGENTS.md) and [the specifications index](../specs/README.md) before you change repository rules.
Read [release notes](../RELEASE_NOTES.md) for changes in each version.

## Validate changes

Run the aggregate checks before you commit:

```sh
npm test
```

The aggregate command checks tests, lint, formatting, dependencies, and the browser build.
Run focused tests by passing one or more test file paths:

```sh
npm test -- tests/backend/config.test.mjs
npm test -- tests/backend/config.test.mjs tests/frontend/service/worker.test.mjs
```

Run `npm run lint`, `npm run audit`, and `npm run format:check` to run individual checks.
Run `npm run format` to apply the repository formatter.

## Troubleshooting

If the collector cannot read the latest ID, check the database connection and the account privileges.
After you restore access, start the server again and check `/ready`.

If the server rejects `PORT`, set an integer from `1` through `65535`.
If the server cannot open its port, stop the process that uses it or set a different port.
If `/client.js` returns HTTP 404, run `npm run build` and confirm that `dist/client.js` exists.

If an API request returns HTTP 400, check its path, query, and JSON body against the schema above.
If the dashboard fails offline, restore the network connection. The dashboard requires a live connection.
If browser checks cannot start Chrome, run `npm run puppeteer` before the checks.
If Compose reports an unhealthy container, check the server logs and both health routes.

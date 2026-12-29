# Log API guide

The log API returns stored messages to readers with access.
Use a dashboard session or a bearer token configured through `SYSLOGD_API_TOKEN`.
The token grants access to all logs. Keep it private.

## Read history

Send a `GET` request to `/api/logs`.
The response contains a maximum of 100 records in chronological order.

| Field      | Meaning                                  |
| ---------- | ---------------------------------------- |
| `rows`     | The records in the page.                 |
| `previous` | The cursor for an older page, or `null`. |
| `live`     | The cursor for the live stream.          |

Use the `previous` value as the `before` query parameter to read older records.
Use each cursor without changing its contents.
If no older matching records remain, the API returns `null` for `previous`.
A page with 100 records can include `previous` when older matches exist.

## Follow messages

Send a `GET` request to `/api/logs/live` with the `live` value as the `cursor` parameter.
The response uses server-sent events.
Each message includes a JSON record and an event ID.
To continue a stream, send the last event ID in the `Last-Event-ID` header.

The server checks `Last-Event-ID` first.
If the header lacks a valid ID, the server uses the query cursor.
If both checks fail, the server returns HTTP 400.

Before a filtered history request or live poll, the server records the latest stored ID.
If filtered history has no matches, the live cursor uses that ID.
A full live page advances only to the last message it sends.
A shorter page can skip unmatched records through that ID.
Later matches remain available to later polls.
If the database has no records, the cursor starts at zero for the current day.

## Filter records

Use the same filters for history and live requests.

| Parameter                     | Meaning                                           |
| ----------------------------- | ------------------------------------------------- |
| `hostname`, `application`     | Match host or application names.                  |
| `remote_address`, `transport` | Match sender addresses or transport names.        |
| `facility`, `severity`        | Match syslog codes.                               |
| `q`, `exclude`                | Include or exclude text in the stored line.       |
| `from`, `until`               | Set receipt time boundaries in Unix milliseconds. |
| `minutes`                     | Limit records to a recent interval.               |

Separate multiple values with commas for name, address, transport, and syslog code filters.
The API accepts a maximum of 24 values for each filter.
A filtered live stream skips nonmatching records, then sends later matches without querying earlier rows again.

## Responses

Each record includes its cursor, receipt time, transport, sender address, and stored line.
The record also includes parsed fields when the collector can identify them.
The API returns HTTP 401 when the request lacks valid authorization.
The history route returns HTTP 400 for an invalid `before` cursor.

export default `Read stored syslog messages or follow live messages.

Usage: syslog-cli logs [options]
       syslog-cli --help
       syslog-cli --version

Set SYSLOGD_API_TOKEN to read logs.
SYSLOGD_API_URL defaults to http://127.0.0.1:1090.
By default, the CLI prints recent messages as text and exits.

  --limit N            Show 1 to 10000 messages. The default is 100.
  --follow, -f         Continue with live messages.
  --json               Print one JSON object per line.
  --severity LIST      Use comma-separated names (such as unknown) or codes from 0 to 7.
  --since DURATION     Use minutes, hours or days (15m, 1h, 7d).
  --host NAME          Match a hostname.
  --source IP          Match a sender address.
  --app NAME           Match an application.
  --facility CODE      Use a code from 0 to 23.
  --transport TYPE     Use tcp or udp.
  --search TEXT        Include matching text.
  --exclude TEXT       Exclude matching text.
  --help, -h           Show help.
  --version, -v        Show the version.`;

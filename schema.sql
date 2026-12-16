-- MariaDB 12.3.4 bootstrap schema for syslogd.
-- This creates today's table. The collector creates each next daily table during rollover.
-- Grant the runtime account CREATE, INSERT, and SELECT privileges on `syslog` separately.

CREATE DATABASE IF NOT EXISTS `syslog`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `syslog`;

SET @syslog_v2_daily_table = CONCAT('syslog_v2_', DATE_FORMAT(CURRENT_DATE(), '%Y%m%d'));
SET @syslog_v2_create_sql = CONCAT(
  'CREATE TABLE IF NOT EXISTS `',
  @syslog_v2_daily_table,
  '` (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    received_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    transport ENUM(''tcp'', ''udp'') NOT NULL,
    remote_address VARCHAR(45) NOT NULL,
    remote_port INT UNSIGNED NULL,
    raw_line MEDIUMTEXT NOT NULL,
  severity SMALLINT NOT NULL, facility SMALLINT NOT NULL,
  event_time TEXT, hostname TEXT, application TEXT, pid TEXT, msgid TEXT, structured MEDIUMTEXT, message MEDIUMTEXT,
  KEY ix_level (severity, facility), KEY ix_host (hostname(100)), KEY ix_app (application(100)), KEY ix_event (event_time(40)),
    PRIMARY KEY (id),
    KEY ix_received_at (received_at),
    KEY ix_transport_received_at (transport, received_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
);

PREPARE create_syslog_v2_daily_table FROM @syslog_v2_create_sql;
EXECUTE create_syslog_v2_daily_table;
DEALLOCATE PREPARE create_syslog_v2_daily_table;

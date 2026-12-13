const supportedLogLevels = new Set(["error", "warn", "info", "http", "verbose", "debug", "silly"]);

export default function validateApplicationConfig(configuration) {
  const { tcpEndpoint, logLevel } = configuration;
  if (!Number.isInteger(tcpEndpoint) || tcpEndpoint < 1 || tcpEndpoint > 65535) {
    throw new RangeError("tcpEndpoint must be an integer from 1 through 65535");
  }
  if (!supportedLogLevels.has(logLevel)) {
    throw new RangeError(`LOG_LEVEL must be one of: ${[...supportedLogLevels].join(", ")}`);
  }
  return configuration;
}

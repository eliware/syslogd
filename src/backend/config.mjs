import parseTcpEndpoint from "./port.mjs";
import validateApplicationConfig from "./config/validation.mjs";
import loadCollectorConfig from "./syslog/config.mjs";

export default function loadApplicationConfig({ environment }) {
  return validateApplicationConfig({
    tcpEndpoint: parseTcpEndpoint(environment.PORT),
    logLevel: environment.LOG_LEVEL ?? "info",
    collector: loadCollectorConfig(environment),
  });
}

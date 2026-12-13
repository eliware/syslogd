import parseTcpEndpoint from "./port.mjs";
import validateApplicationConfig from "./config/validation.mjs";

export default function loadApplicationConfig({ environment }) {
  return validateApplicationConfig({
    tcpEndpoint: parseTcpEndpoint(environment.PORT),
    logLevel: environment.LOG_LEVEL ?? "info",
  });
}

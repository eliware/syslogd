import dgram from "node:dgram";
import { once } from "node:events";
import net from "node:net";
import createTcpDecoder from "./tcp-decoder.mjs";

export default function createSyslogListeners({
  port,
  onMessage,
  log,
  host = "0.0.0.0",
  network = net,
  datagrams = dgram,
}) {
  const sockets = new Set();
  let tcp;
  let udp;
  let tcpReady = false;
  let udpReady = false;
  let tcpOpen = false;
  let udpOpen = false;

  function accept(socket) {
    sockets.add(socket);
    const decoder = createTcpDecoder((line) =>
      onMessage({ transport: "tcp", address: socket.remoteAddress, port: socket.remotePort, line }),
    );
    socket.on("data", decoder.write);
    socket.on("end", decoder.end);
    socket.on("close", () => sockets.delete(socket));
    socket.on("error", (error) => log.error("TCP socket error", { error: error.message }));
  }

  async function start() {
    tcp = network.createServer(accept);
    tcp.on("error", (error) => {
      tcpReady = false;
      log.error("TCP listener error", { error: error.message });
    });
    const tcpListening = once(tcp, "listening");
    tcp.listen(port, host);
    await tcpListening;
    tcpOpen = true;
    tcpReady = true;

    udp = datagrams.createSocket("udp4");
    udp.on("message", (message, source) =>
      onMessage({
        transport: "udp",
        address: source.address,
        port: source.port,
        line: message.toString("utf8"),
      }),
    );
    udp.on("error", (error) => {
      udpReady = false;
      log.error("UDP listener error", { error: error.message });
    });
    const udpListening = once(udp, "listening");
    udp.bind(tcp.address().port, host);
    await udpListening;
    udpOpen = true;
    udpReady = true;
  }

  async function stop() {
    for (const socket of sockets) socket.destroy();
    const closing = [];
    if (tcpOpen) closing.push(new Promise((resolve) => tcp.close(resolve)));
    if (udpOpen) closing.push(new Promise((resolve) => udp.close(resolve)));
    tcpOpen = false;
    udpOpen = false;
    tcpReady = false;
    udpReady = false;
    await Promise.all(closing);
  }

  return { start, stop, isReady: () => tcpReady && udpReady };
}

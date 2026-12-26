import { EventEmitter } from "node:events";
import { expect, jest, test } from "@jest/globals";
import createSyslogListeners from "../../../src/backend/syslog/listeners.mjs";

function createFakeNetwork(failure) {
  const tcp = new EventEmitter();
  const udp = new EventEmitter();
  const state = {};
  tcp.listen = jest.fn(() =>
    queueMicrotask(() => tcp.emit(failure === "tcp" ? "error" : "listening", new Error("bind"))),
  );
  tcp.address = () => ({ port: 1234 });
  tcp.close = jest.fn((done) => done());
  udp.bind = jest.fn(() =>
    queueMicrotask(() => udp.emit(failure === "udp" ? "error" : "listening", new Error("bind"))),
  );
  udp.close = jest.fn((done) => done());
  return {
    tcp,
    udp,
    state,
    network: { createServer: (accept) => ((state.accept = accept), tcp) },
    datagrams: { createSocket: () => udp },
  };
}

test("receives messages and marks listener errors as unavailable", async () => {
  const fake = createFakeNetwork();
  const onMessage = jest.fn();
  const log = { error: jest.fn() };
  const listeners = createSyslogListeners({ port: 1514, onMessage, log, ...fake });
  expect(listeners.isReady()).toBe(false);
  await listeners.start();
  expect(listeners.isReady()).toBe(true);
  expect(fake.udp.bind).toHaveBeenCalledWith(1234, "0.0.0.0");
  const socket = new EventEmitter();
  socket.remoteAddress = "127.0.0.1";
  socket.remotePort = 1111;
  socket.destroy = jest.fn();
  fake.state.accept(socket);
  socket.emit("data", Buffer.from("hello\n"));
  socket.emit("end");
  socket.emit("error", new Error("socket"));
  socket.emit("close");
  const openSocket = new EventEmitter();
  openSocket.destroy = jest.fn();
  fake.state.accept(openSocket);
  fake.udp.emit("message", Buffer.from("world"), { address: "127.0.0.2", port: 2222 });
  expect(onMessage.mock.calls).toEqual([
    [{ transport: "tcp", address: "127.0.0.1", port: 1111, line: "hello" }],
    [{ transport: "udp", address: "127.0.0.2", port: 2222, line: "world" }],
  ]);
  fake.tcp.emit("error", new Error("tcp"));
  fake.udp.emit("error", new Error("udp"));
  expect(listeners.isReady()).toBe(false);
  expect(log.error).toHaveBeenCalledTimes(3);
  await listeners.stop();
  expect(openSocket.destroy).toHaveBeenCalledTimes(1);
});

test.each(["tcp", "udp"])("cleans up after a %s bind failure", async (failure) => {
  const fake = createFakeNetwork(failure);
  const listeners = createSyslogListeners({
    port: 1514,
    onMessage: jest.fn(),
    log: { error: jest.fn() },
    ...fake,
  });
  await expect(listeners.start()).rejects.toThrow("bind");
  await listeners.stop();
  expect(listeners.isReady()).toBe(false);
  expect(fake.tcp.close).toHaveBeenCalledTimes(failure === "udp" ? 1 : 0);
  expect(fake.udp.close).toHaveBeenCalledTimes(failure === "udp" ? 1 : 0);
});

test("stops after a UDP close error", async () => {
  const fake = createFakeNetwork();
  const listeners = createSyslogListeners({
    port: 1514,
    onMessage: jest.fn(),
    log: { error: jest.fn() },
    ...fake,
  });
  await listeners.start();
  fake.udp.close.mockImplementation(() => {
    throw new Error("already closed");
  });
  await listeners.stop();
});

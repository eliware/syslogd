import { jest } from "@jest/globals";
import registerDashboardRoutes from "../src/backend/dashboard/routes.mjs";
export default function setup() {
  const hooks = new Map();
  const routes = new Map();
  const server = {
    addHook: (name, handler) => hooks.set(name, handler),
    get: (path, ...handlers) => routes.set(path, handlers),
    post: (path, handler) => routes.set(path, [handler]),
  };
  const auth = {
    session: jest.fn().mockReturnValue(true),
    login: jest.fn(),
    callback: jest.fn(),
    logout: jest.fn(),
  };
  const logs = {
    history: jest.fn().mockResolvedValue({ rows: [] }),
    after: jest.fn().mockResolvedValue([]),
    latest: jest.fn().mockResolvedValue(null),
  };
  registerDashboardRoutes(server, { logs }, {}, () => auth);
  return { hooks, routes, auth, logs };
}

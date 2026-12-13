import renderHome from "./client.mjs";

export default function startClient(documentObject, browserNavigator) {
  renderHome(documentObject);

  if (browserNavigator?.serviceWorker) {
    return browserNavigator.serviceWorker
      .register("/service-worker.js")
      .catch((error) => console.error("Offline support setup failed.", error));
  }
}

startClient(document, navigator);

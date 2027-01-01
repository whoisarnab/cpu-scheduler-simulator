import { parentPort, workerData } from "node:worker_threads";

globalThis.self = globalThis;
globalThis.location = {
  href: workerData.bundleUrl,
  origin: "file://",
};
globalThis.postMessage = (message) => parentPort.postMessage(message);
Object.defineProperty(globalThis, "onmessage", {
  configurable: true,
  set(handler) {
    parentPort.on("message", (data) => handler({ data }));
  },
});

await import(workerData.bundleUrl);

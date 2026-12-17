// The Notion SDK imports node-fetch through CommonJS. Use the Worker runtime.
const workerFetch = (...args) => globalThis.fetch(...args);

export default workerFetch;

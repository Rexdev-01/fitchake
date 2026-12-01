import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));

export default {
  devIndicators: false,
  outputFileTracingRoot: root,
  turbopack: { root },
};

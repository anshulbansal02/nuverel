import { defineCliConfig } from "sanity/cli";
import { api } from "./project";
export default defineCliConfig({
  api,
  deployment: { appId: "pvugnhz6vgnoc6vpuq20s5h6", autoUpdates: false },
});

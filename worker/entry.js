import { WorkerEntrypoint } from "cloudflare:workers";
import { sendPortalLogin } from "./mail.js";

export { default } from "./index.js";

// This named RPC entrypoint has no public HTTP route.
export class PortalMailer extends WorkerEntrypoint {
  async sendLogin(message) {
    await sendPortalLogin(this.env, message);
  }
}

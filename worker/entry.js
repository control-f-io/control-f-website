import { WorkerEntrypoint } from "cloudflare:workers";
import { sendPortalLogin, portalMailStatus } from "./mail.js";

export { default } from "./index.js";

// This named RPC entrypoint has no public HTTP route.
export class PortalMailer extends WorkerEntrypoint {
  async sendLogin(message) {
    return await sendPortalLogin(this.env, message);
  }
  async deliveryStatus(email) {
    return portalMailStatus(this.env, email);
  }
}

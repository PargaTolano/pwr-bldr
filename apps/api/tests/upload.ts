import type { Agent } from "./helpers";

/** Posts the multipart form the web app sends. */
export function create(agent: Agent, data: object | string, images: [Buffer, string][] = []) {
  const req = agent
    .post("/api/exercises")
    .set("X-Requested-With", "pwr-bldr")
    .field("data", typeof data === "string" ? data : JSON.stringify(data));
  for (const [buffer, name] of images) void req.attach("images", buffer, name);
  return req;
}

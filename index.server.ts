import type { PluginServerContext } from "@getpaseo/plugin/server";
import { asksRpc, type Ask } from "./shared/asks";

export default function contribute(server: PluginServerContext) {
  const cache = new Map<string, { asks?: Ask[]; version: number; saved: number; ready: Promise<void>; stop: () => void; used: number }>();
  const timer = setInterval(() => {
    for (const [id, data] of cache) {
      if (Date.now() - data.used < 10 * 60_000) continue;
      data.stop();
      cache.delete(id);
    }
  }, 60_000);

  server.handle(asksRpc, async ({ agentId, last }, { paseo }) => {
    const agent = paseo.agents.ref(agentId);
    let data = cache.get(agentId);
    if (!data) {
      const next = { asks: undefined as Ask[] | undefined, version: 0, saved: -1, ready: Promise.resolve(), stop: () => {}, used: Date.now() };
      const stop = agent.timeline.subscribe(({ event }) => {
        if (["error", "replacement", "rewind", "subscription_restored"].includes(event.type)) {
          next.asks = undefined;
          next.version++;
          if (event.type === "error") { next.stop(); cache.delete(agentId); }
        } else if (event.type === "timeline" && event.item.type === "user_message") {
          next.version++;
        }
      });
      next.stop = stop;
      next.ready = stop.ready;
      data = next;
      cache.set(agentId, data);
    }
    try { await data.ready; } catch (error) { data.stop(); if (cache.get(agentId) === data) cache.delete(agentId); throw error; }
    if (cache.get(agentId) !== data) throw new Error("Timeline subscription stopped");
    data.used = Date.now();
    while (true) {
      const version = data.version;
      const old = data.asks;
      if (!last && old && data.saved === version) return old;
      const found: Ask[] = [];
      let page = await agent.timeline.refetch({ direction: "tail", limit: 200 });
      let matched = false;
      while (true) {
        const items = page.entries.flatMap(({ item, seqStart, timestamp }) => item.type === "user_message" ? [{
          id: String(seqStart),
          keys: [item.messageId, item.clientMessageId].filter((key) => key !== undefined),
          time: timestamp,
          text: item.text.trim() || "(attachment only)",
        }] : []);
        const index = old?.length ? items.findIndex((item) => item.id === old[old.length - 1].id) : -1;
        if (index >= 0) {
          found.unshift(...items.slice(index + 1));
          matched = true;
          break;
        }
        found.unshift(...items);
        if ((!old && last && found.length) || !page.hasOlder || !page.startCursor) break;
        page = await agent.timeline.refetch({ direction: "before", cursor: page.startCursor, limit: 200 });
      }
      if (version !== data.version) continue;
      const result = matched ? [...old!, ...found] : found;
      if (!last || old) { data.asks = result; data.saved = version; }
      return last ? result.slice(-1) : result;
    }
  });

  return () => {
    clearInterval(timer);
    for (const data of cache.values()) data.stop();
    cache.clear();
  };
}

import type { PluginClientContext } from "@getpaseo/plugin/client";

type Agent = ReturnType<PluginClientContext["paseo"]["agents"]["ref"]>;
export type Ask = { id: string; time: string; text: string };

// 최근 기록부터 거슬러 읽으며 내가 보낸 질문만 모은다. last면 마지막 질문을 찾는 즉시 멈춘다.
export async function getAsks(agent: Agent, last = false) {
  const asks: Ask[] = [];
  let page = await agent.timeline.refetch({ direction: "tail", limit: 200 });
  while (true) {
    const found = page.entries.flatMap(({ item, seqStart, timestamp }) =>
      item.type === "user_message"
        ? [{ id: String(seqStart), time: timestamp, text: item.text.trim() || "(첨부만 보냄)" }]
        : [],
    );
    asks.unshift(...found);
    if (last && asks.length) return asks.slice(-1);
    if (!page.hasOlder || !page.startCursor) return asks;
    page = await agent.timeline.refetch({
      direction: "before",
      cursor: page.startCursor,
      limit: 200,
    });
  }
}

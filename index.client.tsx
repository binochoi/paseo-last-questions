import type { PluginButtonRegistration, PluginClientContext } from "@getpaseo/plugin/client";
import { Platform } from "react-native";
import { LastIcon } from "./client/last";
import { List } from "./client/list";
import { text } from "./client/text";

type Agent = { id: string; workspaceId?: string | null };

export default function contribute(client: PluginClientContext) {
  const pills = new Map<string, { workspaceId: string; pill: PluginButtonRegistration }>();
  const stop = new AbortController();

  const remove = (id: string) => {
    pills.get(id)?.pill.remove();
    pills.delete(id);
  };

  const add = ({ id, workspaceId }: Agent) => {
    // 이미 있는 버튼을 다시 만들면 열린 창이 닫히므로 그대로 둔다.
    if (stop.signal.aborted || pills.get(id)?.workspaceId === workspaceId) return;
    remove(id);
    if (!workspaceId) return;
    // 웹에서는 카드를 붙일 자리로만 쓰고 숨긴다. 휴대폰 앱에서는 버튼으로 보인다.
    const pill = client.addComposerPill({
      id: "last",
      workspaceId,
      agentId: id,
      button: {
        title: text.message("last"),
        icon: Platform.OS === "web" ? LastIcon : "History",
        behavior: { kind: "popover", Content: List },
      },
    });
    pills.set(id, { workspaceId, pill });
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  const retry = (error: unknown) => {
    if (stop.signal.aborted || timer) return;
    console.error("Couldn't read the chat list", error);
    timer = setTimeout(() => {
      timer = undefined;
      watch();
    }, 3000);
  };
  const watch = () => {
    void client.paseo.agents.list({ subscribe: {}, signal: stop.signal }).then(({ subscription }) => {
      if (stop.signal.aborted) return;
      subscription.subscribe({
        snapshot({ entries }) {
          const ids = new Set(entries.map(({ agent }) => agent.id));
          for (const id of [...pills.keys()]) if (!ids.has(id)) remove(id);
          for (const { agent } of entries) add(agent);
        },
        update(message) {
          if (message.type !== "agent_update") return;
          const update = message.payload;
          if (update.kind === "remove") remove(update.agentId);
          else add(update.agent);
        },
        error: retry,
      });
    }).catch(retry);
  };
  watch();

  return () => {
    stop.abort();
    if (timer) clearTimeout(timer);
    for (const id of [...pills.keys()]) remove(id);
  };
}

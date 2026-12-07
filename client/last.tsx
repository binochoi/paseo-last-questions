import { type PluginButtonIconProps, usePaseo, useRpc, useTranslation } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef } from "react";
import { View } from "react-native";
import { asksRpc } from "../shared/asks";
import { showTime } from "./list";
import { text } from "./text";
import { addRow, type Row } from "./web";

const dayTime = (time: string) => showTime(time).replace("\n", " ");

function useLast(agentId: string) {
  const read = useRpc(asksRpc);
  return useQuery({
    queryKey: ["last", agentId],
    queryFn: async () => (await read({ agentId, last: true }))[0] ?? null,
  });
}

// 새 질문이 올라오거나 기록이 바뀌면 다시 읽는다.
const changes = ["subscription_restored", "replacement", "rewind"];

// 아이콘은 보이는 채팅에서만 그려지므로, 여기서 읽으면 다른 채팅은 읽지 않는다.
export function LastIcon(props: PluginButtonIconProps) {
  const agentId = props.context === "agent" ? props.agentId : "";
  const { foreground, foregroundMuted, surface2, border } = props.theme.colors;
  const { t } = useTranslation(text);
  const say = useRef(t);
  say.current = t;
  const paseo = usePaseo();
  const read = useRpc(asksRpc);
  const spot = useRef<View>(null);
  const row = useRef<Row>(null);
  const { data, refetch } = useLast(agentId);

  useEffect(() => {
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stop: ReturnType<ReturnType<typeof paseo.agents.ref>["timeline"]["subscribe"]> | undefined;
    const watch = () => {
      stop = paseo.agents.ref(agentId).timeline.subscribe(({ event }) => {
        if (event.type === "error" && !done && !timer) {
          timer = setTimeout(() => {
            timer = undefined;
            watch();
          }, 3000);
        }
        const asked = event.type === "timeline" && event.item.type === "user_message";
        if (asked || changes.includes(event.type)) void refetch();
      });
      void stop.ready.then(() => {
        if (!done) void refetch();
      }).catch(() => {});
    };
    watch();
    return () => {
      done = true;
      if (timer) clearTimeout(timer);
      stop?.();
    };
  }, [paseo, agentId, refetch]);

  // 카드가 나타나기 전까지 버튼을 남겨 둔다.
  useLayoutEffect(() => {
    const made = addRow(spot.current, () => read({ agentId }), dayTime, (key) => say.current(key));
    row.current = made;
    return () => made.remove();
  }, [read, agentId]);

  useEffect(() => {
    if (!data) return;
    const look = { text: foreground, soft: foregroundMuted, back: surface2, line: border };
    row.current?.draw(data, look);
  }, [paseo, agentId, data, foreground, foregroundMuted, surface2, border]);

  return (
    <View ref={spot}>
      <Icon name="History" size={props.size} color={props.color} />
    </View>
  );
}

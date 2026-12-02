import { type PluginButtonIconProps, usePaseo } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef } from "react";
import { View } from "react-native";
import { getAsks } from "./asks";
import { showTime } from "./list";
import { addRow, type Row } from "./web";

const dayTime = (time: string) => showTime(time).replace("\n", " ");

function useLast(agentId: string) {
  const paseo = usePaseo();
  return useQuery({
    queryKey: ["last", agentId],
    queryFn: async () => (await getAsks(paseo.agents.ref(agentId), true))[0] ?? null,
  });
}

// 새 질문이 올라오거나 기록이 바뀌면 다시 읽는다.
const changes = ["subscription_restored", "replacement", "rewind"];

// 아이콘은 보이는 채팅에서만 그려지므로, 여기서 읽으면 다른 채팅은 읽지 않는다.
export function LastIcon(props: PluginButtonIconProps) {
  const agentId = props.context === "agent" ? props.agentId : "";
  const { foreground, foregroundMuted, surface2, border } = props.theme.colors;
  const paseo = usePaseo();
  const spot = useRef<View>(null);
  const row = useRef<Row>(null);
  const { data, refetch } = useLast(agentId);

  useEffect(() => {
    const stop = paseo.agents.ref(agentId).timeline.subscribe(({ event }) => {
      const asked = event.type === "timeline" && event.item.type === "user_message";
      if (asked || changes.includes(event.type)) void refetch();
    });
    return () => stop();
  }, [paseo, agentId, refetch]);

  // 버튼이 잠깐 보였다 사라지지 않게 그리기 전에 숨긴다.
  useLayoutEffect(() => {
    const made = addRow(spot.current, () => getAsks(paseo.agents.ref(agentId)), dayTime);
    row.current = made;
    return () => made.remove();
  }, [paseo, agentId]);

  useEffect(() => {
    if (!data) return;
    const look = { text: foreground, soft: foregroundMuted, back: surface2, line: border };
    row.current?.draw(dayTime(data.time), data.text, look);
  }, [paseo, agentId, data, foreground, foregroundMuted, surface2, border]);

  return (
    <View ref={spot}>
      <Icon name="History" size={props.size} color={props.color} />
    </View>
  );
}

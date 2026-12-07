import { type PluginButtonContentProps, useRpc, useTranslation } from "@getpaseo/plugin/client";
import { ScrollView } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useRef } from "react";
import { Text, View } from "react-native";
import { asksRpc } from "../shared/asks";
import { text } from "./text";

export function showTime(time: string) {
  const date = new Date(time);
  const two = (n: number) => String(n).padStart(2, "0");
  const clock = `${two(date.getHours())}:${two(date.getMinutes())}`;
  const today = date.toDateString() === new Date().toDateString();
  return today ? clock : `${date.getMonth() + 1}/${date.getDate()}\n${clock}`;
}

export function List(props: PluginButtonContentProps) {
  const { theme, layout } = props;
  const agentId = props.context === "agent" ? props.agentId : "";
  const { t } = useTranslation(text);
  const read = useRpc(asksRpc);
  const scroll = useRef<any>(null);
  const { data, error } = useQuery({
    queryKey: ["asks", agentId],
    queryFn: () => read({ agentId }),
    staleTime: 0,
    refetchOnMount: "always",
  });
  const { foreground, foregroundMuted, border, accent } = theme.colors;
  // 창은 420까지만 넓어지므로 양쪽 여백을 뺀 폭에 맞춘다.
  const width = layout.compact ? undefined : 392;

  if (!data?.length) {
    const note = t(error ? "failed" : data ? "none" : "loading");
    return <Text style={{ width, padding: 16, color: foregroundMuted }}>{note}</Text>;
  }

  return (
    <View style={{ width }}>
      <Text style={{ padding: 8, color: foreground, fontSize: 15, fontWeight: "600" }}>
        {t("old")}
      </Text>
      <ScrollView
        ref={scroll}
        style={{ maxHeight: 360 }}
        // 마지막 질문부터 보이게 맨 아래로 내린다.
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
      >
        {data.map((ask, i) => (
          <View
            key={ask.id}
            style={{
              flexDirection: "row",
              gap: 12,
              paddingVertical: 12,
              paddingHorizontal: 8,
              borderTopWidth: 1,
              borderTopColor: border,
            }}
          >
            <Text style={{ width: 44, color: foregroundMuted, fontSize: 13, lineHeight: 20 }}>
              {showTime(ask.time)}
            </Text>
            <View style={{ flex: 1, gap: 4 }}>
              <Text selectable style={{ color: foreground, fontSize: 14, lineHeight: 20 }}>
                {ask.text}
              </Text>
              {i === data.length - 1 && (
                <Text style={{ color: accent, fontSize: 12 }}>{t("last")}</Text>
              )}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

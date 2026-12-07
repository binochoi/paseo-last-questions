import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

export const ask = z.object({ id: z.string(), keys: z.array(z.string()), time: z.string(), text: z.string() });
export type Ask = z.infer<typeof ask>;
export const asksRpc = defineRpc({
  name: "asks.read",
  input: z.object({ agentId: z.string(), last: z.boolean().optional() }),
  output: z.array(ask),
});

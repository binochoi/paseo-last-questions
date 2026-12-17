import { Platform } from "react-native";
import type { Ask } from "./asks";
import type { Say } from "./text";

const isWeb = Platform.OS === "web";

type Look = { text: string; soft: string; back: string; line: string };
export type Row = { draw(ask: Ask, look: Look): void; remove(): void };

const CHAT = '[data-testid="agent-chat-scroll"]';
let open = true;
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

// 대화 목록 맨 끝에 마지막 질문 줄을 붙인다. start는 입력창 위 버튼 안에 있는 요소다.
// getOld는 이전 질문을 읽는다. 펼칠 때만 부른다.
export function addRow(start: any, getOld: () => Promise<Ask[]>, showTime: (time: string) => string, say: Say): Row {
  if (!isWeb || !start) return { draw() {}, remove() {} };
  // 카드를 붙인 뒤에만 버튼을 숨긴다.
  const pill = start.closest("button, [role=button]");
  const display = pill?.style.display;
  const doc = (globalThis as any).document;
  const make = (tag: string, style: object) => {
    const el = doc.createElement(tag);
    Object.assign(el.style, { boxSizing: "border-box", fontFamily: "inherit", ...style });
    return el;
  };

  // 아래 여백은 입력창 위 버튼들이 줄을 가리지 않게 한다.
  // order로 늘 맨 끝에 두어, 새 답변이 붙어도 그 아래에 남는다.
  const row = make("div", { order: "9999", width: "100%", padding: "0 8px 40px", margin: "0 auto" });
  const card = make("div", { borderRadius: "12px", overflow: "hidden" });
  const head = make("button", {
    display: "flex", gap: "8px", width: "100%", padding: "10px 14px", border: "0",
    background: "none", color: "inherit", fontSize: "13px", textAlign: "left", cursor: "pointer",
  });
  const name = make("span", { flexShrink: "0" });
  const line = make("span", {
    flex: "1", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis",
  });
  const mark = make("span", { flexShrink: "0" });
  const body = make("div", {
    padding: "0 14px 12px", maxHeight: "240px", overflowY: "auto", whiteSpace: "pre-wrap",
    overflowWrap: "anywhere", fontSize: "15px", lineHeight: "22px", userSelect: "text", cursor: "pointer",
  });
  const more = make("button", {
    display: "block", width: "100%", padding: "10px 14px", border: "0",
    background: "none", color: "inherit", fontSize: "13px", textAlign: "left", cursor: "pointer",
  });
  const old = make("div", { maxHeight: "320px", overflowY: "auto", userSelect: "text" });
  row.dataset.lastQuestion = "true";
  head.type = more.type = "button";
  head.append(name, line, mark);
  card.append(head, body, more, old);
  row.append(card);

  let last: Ask | undefined;
  let jump = 0;
  // 앱은 전에 연 채팅을 숨겨서 남겨 두므로, 이 버튼과 가장 가까운 채팅을 고른다.
  // 그 채팅이 숨어 있으면 고르지 않는다. 더 위로 올라가면 다른 채팅에 카드가 붙는다.
  const findChat = () => {
    for (let el = start.parentElement; el; el = el.parentElement) {
      const chat = el.querySelector(CHAT);
      if (chat) return chat.clientHeight > 0 ? chat : undefined;
    }
  };
  // 보이는 채팅과 같은 화면에 있는 왼쪽 눈금을 찾는다.
  const findTick = (id: string) => {
    for (let el = findChat(); el; el = el.parentElement) {
      const rail = el.querySelector('[data-testid="chat-outline-rail"]');
      if (rail) return rail.clientHeight > 0 ? rail.querySelector(`[data-testid="chat-outline-tick-${id}"]`) : null;
    }
  };

  // 채팅에서 그 질문이 있는 곳으로 간다.
  const go = async (ask: Ask) => {
    const now = ++jump;
    // 왼쪽 눈금이 있으면 눌러서 간다. 아직 안 불러온 질문도 앱이 불러와 준다.
    const tick = findTick(ask.id);
    if (tick) return tick.click();
    // 창이 좁으면 눈금이 없다. 질문이 나올 때까지 위로 올라간다.
    const chat = findChat();
    if (!chat) return;
    const stop = (event: any) => {
      if (event.isTrusted) jump++;
    };
    const hands = ["wheel", "touchstart", "keydown", "pointerdown"];
    for (const hand of hands) chat.addEventListener(hand, stop, { passive: true });
    const find = () =>
      [...chat.querySelectorAll("[data-message-id]")].find((el: any) =>
        ask.keys.includes(el.dataset.messageId),
      ) as any;
    let still = 0;
    let fixed = 0;
    // 맨 위에서 5초 동안 더 불러온 것이 없으면 그만둔다.
    while (now === jump && chat.isConnected && still < 100 && fixed < 10) {
      const el = find();
      const top = chat.scrollTop;
      const tall = chat.scrollHeight;
      if (el) {
        // 위쪽 줄 높이가 뒤늦게 바뀌므로 몇 번 더 맞춘다.
        chat.scrollTop += el.getBoundingClientRect().top - chat.getBoundingClientRect().top - 16;
        fixed++;
      } else {
        // 앱은 휠을 굴려야 옛 기록을 더 불러온다.
        chat.dispatchEvent(new (globalThis as any).WheelEvent("wheel", { deltaY: -1 }));
        chat.scrollTop -= chat.clientHeight;
      }
      await wait(50);
      still = chat.scrollTop === top && chat.scrollHeight === tall ? still + 1 : 0;
    }
    for (const hand of hands) chat.removeEventListener(hand, stop);
  };
  const link = (el: any, getAsk: () => Ask | undefined) => {
    el.tabIndex = 0;
    el.title = say("jump");
    el.setAttribute("role", "button");
    const run = () => {
      const ask = getAsk();
      if (ask) void go(ask);
    };
    el.addEventListener("click", () => {
      // 글자를 끌어서 고르는 중이면 움직이지 않는다.
      if ((globalThis as any).getSelection()?.isCollapsed !== false) run();
    });
    el.addEventListener("keydown", (event: any) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      // 이 키가 채팅까지 올라가면 이동이 멈춘다.
      event.stopPropagation();
      run();
    });
  };
  link(body, () => last);

  let oldOpen = false;
  let edge = "";
  const foldOld = () => {
    more.textContent = oldOpen ? say("hideOld") : say("showOld");
    more.style.display = open ? "block" : "none";
    old.style.display = open && oldOpen ? "block" : "none";
    more.setAttribute("aria-expanded", String(oldOpen));
  };
  // 가까운 질문이 위에 오게 최근 것부터 보여준다.
  const fillOld = async () => {
    if (!old.childElementCount) old.textContent = say("loading");
    old.style.padding = "0 14px 12px";
    try {
      const asks = await getOld();
      const items = asks.slice(0, -1).reverse().map((ask) => {
        const item = make("div", { display: "flex", gap: "12px", padding: "10px 0", borderTop: edge, cursor: "pointer" });
        const time = make("span", { flexShrink: "0", width: "76px", fontSize: "13px", lineHeight: "20px", opacity: "0.65" });
        const text = make("span", { flex: "1", minWidth: "0", whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: "14px", lineHeight: "20px" });
        time.textContent = showTime(ask.time);
        text.textContent = ask.text;
        item.append(time, text);
        link(item, () => ask);
        return item;
      });
      old.replaceChildren(...(items.length ? items : [say("noOld")]));
    } catch {
      old.textContent = say("failed");
    }
  };
  more.addEventListener("click", async () => {
    oldOpen = !oldOpen;
    foldOld();
    if (!oldOpen) return;
    await fillOld();
    row.scrollIntoView({ block: "nearest" });
  });

  const fold = () => {
    foldOld();
    body.style.display = open ? "block" : "none";
    line.style.visibility = open ? "hidden" : "visible";
    mark.textContent = open ? say("close") : say("open");
    head.setAttribute("aria-expanded", String(open));
  };
  head.addEventListener("click", () => {
    open = !open;
    fold();
  });

  const place = () => {
    const list = findChat()?.firstElementChild;
    if (!list || !body.textContent) return;
    if (row.parentElement !== list) {
      // 다른 카드가 먼저 붙어 있으면 치운다.
      for (const el of list.querySelectorAll("[data-last-question]")) el.remove();
      list.append(row);
    }
    if (pill) pill.style.display = "none";
    // 다른 줄과 폭을 맞춘다.
    const rows = list.querySelectorAll("[data-history-row-id] > *");
    for (let el = rows[rows.length - 1]; el; el = el.firstElementChild) {
      const { maxWidth } = getComputedStyle(el);
      if (!maxWidth.endsWith("px")) continue;
      row.style.maxWidth = maxWidth;
      break;
    }
  };
  const getComputedStyle = (globalThis as any).getComputedStyle;
  // 채팅 화면이 새로 그려져 줄이 떨어져 나가면 다시 붙인다.
  const timer = setInterval(() => {
    if (!row.isConnected) {
      if (pill) pill.style.display = display;
      place();
    }
  }, 500);

  return {
    draw(ask, look) {
      last = ask;
      name.textContent = `${say("last")} · ${showTime(ask.time)}`;
      line.textContent = body.textContent = ask.text;
      Object.assign(card.style, { background: look.back, border: `1px solid ${look.line}` });
      edge = `1px solid ${look.line}`;
      more.style.borderTop = edge;
      head.style.color = more.style.color = look.soft;
      body.style.color = old.style.color = look.text;
      fold();
      place();
      if (oldOpen) void fillOld();
    },
    remove() {
      jump++;
      clearInterval(timer);
      row.remove();
      if (pill) pill.style.display = display;
    },
  };
}

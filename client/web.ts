import { Platform } from "react-native";
import type { Ask } from "./asks";

const isWeb = Platform.OS === "web";

type Look = { text: string; soft: string; back: string; line: string };
export type Row = { draw(time: string, text: string, look: Look): void; remove(): void };

const CHAT = '[data-testid="agent-chat-scroll"]';
let open = true;

// 대화 목록 맨 끝에 마지막 질문 줄을 붙인다. start는 입력창 위 버튼 안에 있는 요소다.
// getOld는 이전 질문을 읽는다. 펼칠 때만 부른다.
export function addRow(start: any, getOld: () => Promise<Ask[]>, showTime: (time: string) => string): Row {
  if (!isWeb || !start) return { draw() {}, remove() {} };
  // 카드가 있으니 버튼은 숨긴다. 지우면 카드를 붙일 자리도 사라진다.
  const pill = start.closest("button, [role=button]");
  if (pill) pill.style.display = "none";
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
    overflowWrap: "anywhere", fontSize: "15px", lineHeight: "22px", userSelect: "text",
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

  let oldOpen = false;
  let edge = "";
  const foldOld = () => {
    more.textContent = oldOpen ? "이전 질문 닫기 ▴" : "이전 질문 보기 ▾";
    more.style.display = open ? "block" : "none";
    old.style.display = open && oldOpen ? "block" : "none";
    more.setAttribute("aria-expanded", String(oldOpen));
  };
  // 가까운 질문이 위에 오게 최근 것부터 보여준다.
  const fillOld = async () => {
    if (!old.childElementCount) old.textContent = "불러오는 중…";
    old.style.padding = "0 14px 12px";
    try {
      const asks = await getOld();
      const items = asks.slice(0, -1).reverse().map((ask) => {
        const item = make("div", { display: "flex", gap: "12px", padding: "10px 0", borderTop: edge });
        const time = make("span", { flexShrink: "0", width: "76px", fontSize: "13px", lineHeight: "20px", opacity: "0.65" });
        const text = make("span", { flex: "1", minWidth: "0", whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: "14px", lineHeight: "20px" });
        time.textContent = showTime(ask.time);
        text.textContent = ask.text;
        item.append(time, text);
        return item;
      });
      old.replaceChildren(...(items.length ? items : ["이전 질문이 없어요."]));
    } catch {
      old.textContent = "질문을 불러오지 못했어요.";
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
    mark.textContent = open ? "닫기 ▴" : "열기 ▾";
    head.setAttribute("aria-expanded", String(open));
  };
  head.addEventListener("click", () => {
    open = !open;
    fold();
  });

  const findChat = () => {
    for (let el = start.parentElement; el; el = el.parentElement) {
      const chat = el.querySelector(CHAT);
      if (chat) return chat;
    }
  };
  const place = () => {
    const list = findChat()?.firstElementChild;
    if (!list || !body.textContent) return;
    if (row.parentElement !== list) list.append(row);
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
    if (!row.isConnected) place();
  }, 500);

  return {
    draw(time, text, look) {
      name.textContent = `마지막 질문 · ${time}`;
      line.textContent = text;
      body.textContent = text;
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
      clearInterval(timer);
      row.remove();
    },
  };
}

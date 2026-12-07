import { defineTranslations } from "@getpaseo/plugin/client";

// 앱 언어에 맞춰 보여 줄 글이다. 영어가 기본이다.
export const text = defineTranslations({
  resources: {
    en: {
      last: "Last question",
      old: "Previous questions",
      showOld: "Show previous questions ▾",
      hideOld: "Hide previous questions ▴",
      open: "Open ▾",
      close: "Close ▴",
      jump: "Go to this question",
      loading: "Loading…",
      none: "No questions yet.",
      noOld: "No previous questions.",
      failed: "Couldn't load questions.",
    },
    ko: {
      last: "마지막 질문",
      old: "이전 질문",
      showOld: "이전 질문 보기 ▾",
      hideOld: "이전 질문 닫기 ▴",
      open: "열기 ▾",
      close: "닫기 ▴",
      jump: "이 질문으로 이동",
      loading: "불러오는 중…",
      none: "아직 질문이 없어요.",
      noOld: "이전 질문이 없어요.",
      failed: "질문을 불러오지 못했어요.",
    },
  },
});
export type Say = (key: keyof typeof text.resources.en) => string;

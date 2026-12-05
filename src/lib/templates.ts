import type { ActiveTemplateId, CardTemplate, CardTemplateId } from "./types";
import { ACTIVE_TEMPLATE_IDS, LEGACY_TEMPLATE_IDS } from "./types";

/** Templates still offered in the app; legacy covers were retired. */
export const CARD_TEMPLATES: CardTemplate[] = [
  {
    id: "winter-moonlight",
    name: "",
    subtitle: "",
    accentColor: "#b8954f",
    paperTint: "#f3ede3",
    insideTint: "#fbf8f2",
    defaultMessage: "Under the same winter moon,\nsending you warm wishes\nand quiet starlight.",
  },
  {
    id: "forest-letter",
    name: "",
    subtitle: "",
    accentColor: "#5b7561",
    paperTint: "#dde4da",
    insideTint: "#f7f9f5",
    defaultMessage: "A little letter from the woods,\nwishing you quiet mornings\nand gentle winter magic.",
  },
  {
    id: "gift-atelier",
    name: "",
    subtitle: "",
    accentColor: "#8b3232",
    paperTint: "#f4ece4",
    insideTint: "#fbf8f2",
    defaultMessage: "Wrapped with warmth and cheer,\nmay every little surprise\nbrighten your winter days.",
  },
  {
    id: "snow-town",
    name: "",
    subtitle: "",
    accentColor: "#32445c",
    paperTint: "#eef2f6",
    insideTint: "#fbf8f2",
    defaultMessage: "From a little town under snow,\nmay warm lights find you\nwherever this winter goes.",
  },
  {
    id: "snow-night-train",
    name: "雪夜列车",
    subtitle: "",
    accentColor: "#745069",
    paperTint: "#e9e0ec",
    insideTint: "#faf5fb",
    defaultMessage: "愿这一程风雪之后，\n有灯等你，有人念你。\n圣诞快乐。",
  },
  {
    id: "orange-christmas-eve",
    name: "橘香平安夜",
    subtitle: "",
    accentColor: "#a14a2e",
    paperTint: "#f4e1ca",
    insideTint: "#fff7eb",
    defaultMessage: "给你留了一杯热茶。\n愿这个平安夜，\n窗外有雪，心里有暖。",
  },
  {
    id: "aurora-lighthouse",
    name: "极光灯塔",
    subtitle: "",
    accentColor: "#21565e",
    paperTint: "#dfeae7",
    insideTint: "#f2f8f6",
    defaultMessage: "愿漫长的冬夜里，\n总有一束光照着你的归途。\n圣诞快乐。",
  },
];

export const TEMPLATE_MAP: Record<CardTemplateId, CardTemplate> =
  CARD_TEMPLATES.reduce(
    (acc, item) => ({
      ...acc,
      [item.id]: item,
    }),
    // Legacy covers are retired: old letters still validate, they just
    // render with the default template's look.
    Object.fromEntries(
      LEGACY_TEMPLATE_IDS.map((id) => [
        id,
        CARD_TEMPLATES[0],
      ]),
    ) as Record<CardTemplateId, CardTemplate>,
  );

/** The template a fresh letter starts from (the first active one). */
export const DEFAULT_TEMPLATE_ID: ActiveTemplateId = ACTIVE_TEMPLATE_IDS[0];

export const PRESET_MESSAGES: string[] = [
  "Snow outside,\nwarm inside,\nthinking of you.",
  "愿这个冬天的风雪之外，\n总有一盏暖灯为你而亮。\n圣诞快乐，岁岁常安。",
  "Merry Christmas!\nThank you for making\nthis year so bright.",
  "平安喜乐，万事胜意。\n愿圣诞的星光\n照亮你所有的温柔梦境。",
];

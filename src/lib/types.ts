/** Retired covers still resolve when opening an older letter. */
export const LEGACY_TEMPLATE_IDS = [
  "first-snow",
  "home-christmas",
  "sweet-dreams",
  "lantern-light",
] as const;

/** Templates available for new letters. */
export const ACTIVE_TEMPLATE_IDS = [
  "winter-moonlight",
  "forest-letter",
  "gift-atelier",
  "snow-town",
  "snow-night-train",
  "orange-christmas-eve",
  "aurora-lighthouse",
] as const;

export const CARD_TEMPLATE_IDS = [...LEGACY_TEMPLATE_IDS, ...ACTIVE_TEMPLATE_IDS] as const;
export type ActiveTemplateId = (typeof ACTIVE_TEMPLATE_IDS)[number];
export type CardTemplateId = (typeof CARD_TEMPLATE_IDS)[number];

export interface CardTemplate {
  id: CardTemplateId;
  name: string;
  subtitle: string;
  accentColor: string;
  paperTint: string;
  insideTint: string;
  defaultMessage: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

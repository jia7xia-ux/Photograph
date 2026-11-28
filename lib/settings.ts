export const SETTING_KEYS = [
  "whatsapp_number",
  "xiaohongshu_id",
  "equipment_description",
  "booking_rules",
  "ntu_benefit",
  "nus_benefit",
  "props_description",
  "about_content",
  "contact_information",
] as const;

export type SettingKey = (typeof SETTING_KEYS)[number];
export type SiteSettings = Record<SettingKey, string>;

export const SETTING_LABELS: Record<SettingKey, string> = {
  whatsapp_number: "WhatsApp number",
  xiaohongshu_id: "Xiaohongshu ID",
  equipment_description: "Equipment",
  booking_rules: "Booking rules",
  ntu_benefit: "NTU benefit",
  nus_benefit: "NUS benefit",
  props_description: "Props description",
  about_content: "About",
  contact_information: "Contact information",
};

export function settingsFromRows(rows: { key: string; value: unknown }[]): SiteSettings {
  const out = Object.fromEntries(SETTING_KEYS.map((k) => [k, ""])) as SiteSettings;
  for (const r of rows) {
    if ((SETTING_KEYS as readonly string[]).includes(r.key) && typeof r.value === "string") {
      out[r.key as SettingKey] = r.value;
    }
  }
  return out;
}

export function whatsappLink(number: string, text?: string): string | null {
  const digits = number.replace(/\D/g, "");
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** Multi-line setting -> bullet items (empty lines dropped). */
export function settingLines(text: string): string[] {
  return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
}

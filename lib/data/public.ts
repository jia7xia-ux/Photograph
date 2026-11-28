import "server-only";
import { createSupabasePublicClient } from "@/lib/supabase/server";
import { pricingConfigFromRows, propsFromRows } from "@/lib/pricing/config";
import { settingsFromRows } from "@/lib/settings";
import { publicImageUrl } from "@/lib/env";
import type { GalleryPhoto, PhotoCategory, PublicPricing } from "@/types";

export async function getPublicPricing(): Promise<PublicPricing> {
  const db = createSupabasePublicClient();
  const [cfg, props] = await Promise.all([
    db.from("pricing_config").select("config_key, config_value"),
    db.from("props").select("id, slug, name, name_zh, price, image_path, is_active, display_order").eq("is_active", true).order("display_order"),
  ]);
  if (cfg.error) throw cfg.error;
  if (props.error) throw props.error;
  return {
    config: pricingConfigFromRows(cfg.data),
    props: propsFromRows(props.data).map((p) => ({ ...p, imageUrl: p.imagePath ? publicImageUrl(p.imagePath) : null })),
  };
}

export async function getSiteSettings() {
  const db = createSupabasePublicClient();
  const { data, error } = await db.from("site_settings").select("key, value");
  if (error) throw error;
  return settingsFromRows(data);
}

export async function getCategories(): Promise<PhotoCategory[]> {
  const db = createSupabasePublicClient();
  const { data, error } = await db.from("photo_categories").select("slug, label, display_order").order("display_order");
  if (error) throw error;
  return data.map((c) => ({ slug: c.slug, label: c.label }));
}

export async function getGallery(limit = 200): Promise<GalleryPhoto[]> {
  const db = createSupabasePublicClient();
  const { data, error } = await db
    .from("photos")
    .select("id, title, category, display_path, thumbnail_path, width, height")
    .eq("is_published", true)
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.map((p) => ({
    id: p.id,
    title: p.title,
    category: p.category,
    width: p.width,
    height: p.height,
    thumbUrl: publicImageUrl(p.thumbnail_path),
    displayUrl: publicImageUrl(p.display_path),
  }));
}

export async function getSlots(): Promise<string[]> {
  const db = createSupabasePublicClient();
  const { data, error } = await db.from("slot_definitions").select("slot, is_active, display_order").eq("is_active", true).order("display_order");
  if (error) throw error;
  return data.map((s) => String(s.slot).slice(0, 5));
}

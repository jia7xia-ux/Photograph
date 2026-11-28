import { requireAdmin } from "@/lib/auth/admin";
import { PageTitle } from "@/components/admin/ui";
import { PhotoManager } from "@/components/admin/PhotoManager";

export default async function AdminPhotosPage() {
  const { db } = await requireAdmin();
  const [photos, cats] = await Promise.all([
    db.from("photos").select("id, title, category, thumbnail_path, is_published, display_order, width, height").order("display_order").order("created_at", { ascending: false }),
    db.from("photo_categories").select("slug, label, display_order").order("display_order"),
  ]);
  if (photos.error) throw photos.error;
  if (cats.error) throw cats.error;
  return (
    <>
      <PageTitle>Photos</PageTitle>
      <PhotoManager photos={photos.data} categories={cats.data} />
    </>
  );
}

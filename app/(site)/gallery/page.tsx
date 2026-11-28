import type { Metadata } from "next";
import { JustifiedGallery } from "@/components/gallery/JustifiedGallery";
import { PageBand } from "@/components/layout/PageBand";
import { getCategories, getGallery } from "@/lib/data/public";
import { pickWide } from "@/lib/photos";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Gallery" };

export default async function GalleryPage({ searchParams }: { searchParams: { category?: string } }) {
  const [photos, categories] = await Promise.all([getGallery(), getCategories()]);
  const initial = categories.some((c) => c.slug === searchParams.category) ? searchParams.category! : "all";
  const band = pickWide(photos.slice(1)) ?? pickWide(photos);
  return (
    <>
      <PageBand title="Gallery" imageUrl={band?.displayUrl} alt={band?.title} />
      <div className="sec px-7 sm:px-[4vw]">
        <JustifiedGallery photos={photos} categories={categories} initialCategory={initial} />
      </div>
    </>
  );
}

import Image from "next/image";
import Link from "next/link";
import { PageBand } from "@/components/layout/PageBand";
import { getCategories, getGallery, getSiteSettings } from "@/lib/data/public";
import { pickWide } from "@/lib/photos";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [photos, categories, settings] = await Promise.all([getGallery(40), getCategories(), getSiteSettings()]);
  const hero = pickWide(photos);
  const covers = categories
    .map((c) => ({ c, p: photos.find((p) => p.category === c.slug && p.id !== hero?.id) ?? null }))
    .filter((x) => x.p);
  const used = new Set([hero?.id, ...covers.map((x) => x.p!.id)]);
  const strip = photos.filter((p) => !used.has(p.id)).slice(0, 4);

  return (
    <>
      <PageBand home title="DUDU7" imageUrl={hero?.displayUrl} alt={hero?.title || "DUDU7 photography"} />

      {covers.length > 0 && (
        <section className="wrap sec">
          <p className="eyebrow">{categories.map((c) => c.label).join(" · ")}</p>
          <h2 className="h2">Moments, softly kept</h2>
          <div className="rule" />
          {settings.about_content && <p className="lead -mt-2 mb-10 whitespace-pre-line">{settings.about_content}</p>}
          <div className="mx-auto mt-12 grid max-w-[380px] grid-cols-1 gap-[clamp(12px,2vw,24px)] sm:max-w-none sm:grid-cols-3">
            {covers.map(({ c, p }) => (
              <Link key={c.slug} href={`/gallery?category=${c.slug}`} className="group block text-center">
                <div className="relative aspect-[3/4] overflow-hidden bg-sand">
                  <Image
                    src={p!.thumbUrl}
                    alt={c.label}
                    fill
                    sizes="(min-width: 640px) 33vw, 90vw"
                    className="object-cover transition-transform duration-[1200ms] group-hover:scale-[1.04]"
                  />
                </div>
                <p className="mt-4 font-serif text-xl uppercase tracking-[.2em]">{c.label}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {strip.length > 0 && (
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {strip.map((p) => (
            <Link key={p.id} href="/gallery" className="relative aspect-[4/5] overflow-hidden bg-sand">
              <Image src={p.thumbUrl} alt={p.title || "DUDU7 photograph"} fill loading="lazy" sizes="(min-width: 640px) 25vw, 50vw" className="object-cover" />
            </Link>
          ))}
        </div>
      )}

      <section className="wrap sec text-center">
        <p className="eyebrow">Schedule now</p>
        <h2 className="h2">Book your photo shoot</h2>
        <div className="rule" />
        <Link href="/booking" className="btn-line">
          Check dates
        </Link>
      </section>
    </>
  );
}

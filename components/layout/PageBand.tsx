import Image from "next/image";

/** Wide photo band with an oversized title bleeding off its bottom edge. */
export function PageBand({
  title,
  imageUrl,
  alt = "",
  home = false,
}: {
  title: string;
  imageUrl?: string | null;
  alt?: string;
  home?: boolean;
}) {
  return (
    <div className={`band ${home ? "home" : ""}`}>
      {imageUrl && <Image src={imageUrl} alt={alt} fill priority sizes="100vw" className="object-cover" />}
      <h1>{title}</h1>
      {home && <div className="sub">Photography · Singapore</div>}
    </div>
  );
}

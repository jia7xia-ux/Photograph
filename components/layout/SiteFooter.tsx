import { whatsappLink, type SiteSettings } from "@/lib/settings";
import { Logo } from "./Logo";

function formatPhone(n: string) {
  const d = n.replace(/\D/g, "");
  return d.length === 10 && d.startsWith("65") ? `+65 ${d.slice(2, 6)} ${d.slice(6)}` : `+${d}`;
}

export function SiteFooter({ settings }: { settings: SiteSettings }) {
  const wa = whatsappLink(settings.whatsapp_number);
  return (
    <footer className="border-t border-line px-7 pb-11 pt-14 text-center">
      <div className="mb-5 flex justify-center">
        <Logo />
      </div>
      <div className="flex flex-wrap justify-center gap-x-7 gap-y-1.5 text-xs tracking-[.14em] text-ink-mid">
        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className="hover:text-rose">
            WhatsApp {formatPhone(settings.whatsapp_number)}
          </a>
        )}
        {settings.xiaohongshu_id && <span>小红书 {settings.xiaohongshu_id}</span>}
      </div>
      {settings.contact_information && (
        <p className="mx-auto mt-4 max-w-md whitespace-pre-line text-sm text-ink-muted">{settings.contact_information}</p>
      )}
      <p className="eyebrow mt-5">Singapore</p>
    </footer>
  );
}

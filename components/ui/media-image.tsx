import { cn } from "@/lib/utils";

export function MediaImage({
  src,
  alt,
  className,
  journeyMark,
  arrival,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  journeyMark?: boolean;
  arrival?: string;
}) {
  // Supabase signed URLs have a runtime hostname, so a native image is more reliable here.
  // eslint-disable-next-line @next/next/no-img-element
  return <img data-journey-mark={journeyMark || undefined} data-arrival={arrival} src={src || "/nailong/nailong-3d.webp"} alt={alt} loading="lazy" decoding="async" className={cn(src ? "object-cover" : "bg-amber-50 object-contain p-2", className)} />;
}

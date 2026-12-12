"use client";

import { GlassAlbum } from "@/components/glass/album";
import { lagoonPoses } from "@/components/nailong-companion";
import { MediaImage } from "@/components/ui/media-image";
import {
  GlassAccordion, GlassAccordionItem, GlassAccordionTrigger, GlassAccordionContent,
} from "@/components/liquid-glass/glass-accordion";

const photos = Object.entries(lagoonPoses).map(([pose, { label }]) => ({
  src: `/nailong/lagoon-poses/${pose}.webp`, caption: label, date: "奶龙小相册",
}));

export function CompanionAlbum() {
  return (
    <GlassAccordion variant="tiles" className="jj-details mt-4" tempo="quick">
      <GlassAccordionItem value="poses">
        <GlassAccordionTrigger>奶龙小相册</GlassAccordionTrigger>
        <GlassAccordionContent>
          <GlassAlbum photos={photos}>
            <div className="pose-grid">
              {photos.map((photo, i) => (
                <a key={photo.src} href={photo.src} data-photo={i}>
                  <MediaImage src={photo.src} alt={photo.caption} className="aspect-square w-full" />
                </a>
              ))}
            </div>
          </GlassAlbum>
        </GlassAccordionContent>
      </GlassAccordionItem>
    </GlassAccordion>
  );
}

import type { ReactNode } from "react";
import { NailongCompanion, type NailongPose } from "@/components/nailong-companion";

export const featureScenes = {
  checkin: { pose: "rice", tone: "honey" },
  shop: { pose: "surprise", tone: "rose" },
  orders: { pose: "proud", tone: "rose" },
  calendar: { pose: "date", tone: "lavender" },
  memories: { pose: "snap", tone: "mint" },
  story: { pose: "book", tone: "lavender" },
  daily: { pose: "rest", tone: "lavender" },
  wishes: { pose: "letter", tone: "rose" },
  places: { pose: "map", tone: "lavender" },
  report: { pose: "snap", tone: "rose" },
  wallet: { pose: "treasure", tone: "honey" },
  achievements: { pose: "cheer", tone: "honey" },
  profile: { pose: "pillow", tone: "mint" },
  releases: { pose: "bubbles", tone: "lavender" },
} satisfies Record<string, { pose: NailongPose; tone: string }>;
export type FeatureName = keyof typeof featureScenes;

export function FeatureHero({ feature, children }: { feature: FeatureName; children: ReactNode }) {
  const scene = featureScenes[feature];
  return <section className={`feature-hero tone-${scene.tone}`} data-feature={feature} data-arrival={feature}>
    <div className="feature-hero-copy">{children}</div>
    <div className="feature-hero-scene" aria-hidden="true">
      <span className="scene-orbit" />
      <NailongCompanion pose={scene.pose} className="feature-character" />
    </div>
  </section>;
}

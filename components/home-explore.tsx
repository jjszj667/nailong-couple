import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { TiltCard } from "@/components/fx/tilt-card";
import { NailongCompanion } from "@/components/nailong-companion";
import { Card } from "@/components/ui/card";

const invitations = [
  { feature: "memories", tone: "mint", pose: "snap", label: "回忆相册" },
  { feature: "wishes", tone: "rose", pose: "letter", label: "愿望清单" },
  { feature: "places", tone: "lavender", pose: "map", label: "我们的足迹" },
] as const;

export function HomeExplore() {
  return (
    <Card className="home-explore">
      <h2>两个人的收藏</h2>
      <nav aria-label="两个人的收藏">
        {invitations.map(({ feature, tone, pose, label }) => (
          <TiltCard key={feature} maxTilt={5.5} className="rounded-[24px]">
            <Link href={`/${feature}`} data-entry={`tile-${feature}`} data-journey={feature}
              transitionTypes={["home-journey"]} className={`explore-tile tone-${tone}`}>
              <NailongCompanion pose={pose} className="explore-character" />
              <span>{label}</span><ChevronRight size={17} />
            </Link>
          </TiltCard>
        ))}
      </nav>
    </Card>
  );
}

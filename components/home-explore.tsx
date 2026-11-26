import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { NailongCompanion } from "@/components/nailong-companion";

const invitations = [
  { feature: "memories", tone: "mint", pose: "camera", eyebrow: "OUR MOMENTS", title: "这一刻，值得收藏。", caption: "照片里的小事，也是生活里的大事。", action: "翻翻回忆" },
  { feature: "wishes", tone: "rose", pose: "balloon", eyebrow: "OUR WISHLIST", title: "下一份小期待。", caption: "想吃、想去，和想一起做的事。", action: "写下愿望" },
  { feature: "places", tone: "lavender", pose: "raincoat", eyebrow: "GO TOGETHER", title: "和你，多走一点。", caption: "把路过的风景，变成我们的足迹。", action: "看看足迹" },
] as const;

export function HomeExplore() {
  return <section className="home-explore" aria-label="收藏两个人的生活">
    <div className="section-heading"><div><p className="eyebrow">LITTLE THINGS, BIG LOVE</p><h2>把喜欢的日子，过成日常。</h2></div><span>记录 · 期待 · 一起出发</span></div>
    <div className="explore-grid">
      {invitations.map(({ feature, tone, pose, eyebrow, title, caption, action }) => (
        <Link key={feature} href={`/${feature}`} data-entry={`tile-${feature}`} data-journey={feature} transitionTypes={["home-journey"]} className={`explore-tile tone-${tone}`}>
          <div><span className="eyebrow">{eyebrow}</span><h3>{title}</h3><p>{caption}</p></div>
          {feature === "memories" && <span aria-hidden="true" className="explore-prints"><i /><i /></span>}
          <NailongCompanion pose={pose} className="explore-character" />
          <span className="tile-link">{action} <ArrowUpRight size={16} /></span>
        </Link>
      ))}
    </div>
  </section>;
}

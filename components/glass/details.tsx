import { GlassAccordion, GlassAccordionList, GlassAccordionItem, GlassAccordionTrigger, GlassAccordionContent, GlassAccordionClose } from "@/components/liquid-glass/glass-accordion";
import { X } from "lucide-react";
import type { ReactNode } from "react";

export function WishDetails({ children }: { children: ReactNode }) {
  return <GlassAccordion variant="tiles" className="jj-details min-w-0 flex-1" tempo="quick">
    <GlassAccordionList>
      <GlassAccordionItem value="edit">
        <GlassAccordionTrigger>编辑愿望</GlassAccordionTrigger>
        <GlassAccordionContent keepMounted>{children}</GlassAccordionContent>
      </GlassAccordionItem>
    </GlassAccordionList>
  </GlassAccordion>;
}

export function ReleaseDetails({ children }: { children: ReactNode }) {
  return <GlassAccordion className="jj-details relative mt-3" tempo="quick">
    <GlassAccordionList>
      <GlassAccordionItem value="release">
        <GlassAccordionTrigger>查看完整更新内容</GlassAccordionTrigger>
        <GlassAccordionContent>
          <p className="whitespace-pre-wrap break-words pr-8 text-sm leading-7">{children}</p>
        </GlassAccordionContent>
      </GlassAccordionItem>
    </GlassAccordionList>
    <GlassAccordionClose aria-label="收起更新内容" className="absolute right-2 top-2"><X /></GlassAccordionClose>
  </GlassAccordion>;
}

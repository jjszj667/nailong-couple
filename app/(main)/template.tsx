import { RouteTransition } from "@/components/motion/route-transition";

export default function MainTemplate({ children }: { children: React.ReactNode }) {
  return <RouteTransition>{children}</RouteTransition>;
}

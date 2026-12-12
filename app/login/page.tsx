import { UpdateNotice } from "@/components/release-popup";
import { BirthdaySurprise } from "@/components/birthday-surprise";
import { NailongCompanion } from "@/components/nailong-companion";
import { redirect } from "next/navigation";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { ArrowRight, Heart, Mail, ShieldCheck } from "lucide-react";
import { SkySwitch } from "@/components/glass/sky";
import { PasswordField } from "@/components/glass/password";
import { Brand } from "@/components/layout/brand";
import { loginAction } from "@/app/actions";
import { getCurrentUser } from "@/lib/auth";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { Flash } from "@/components/ui/flash";
import { SubmitButton } from "@/components/ui/submit-button";

export const metadata = { title: "登录" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getCurrentUser()) redirect("/");
  const { error } = await searchParams;
  const configured = hasSupabaseEnv();

  return (
    <main className="login-page">
      <header className="welcome-bar"><Brand /><SkySwitch /></header>
      <section className="welcome-stage">
        <BirthdaySurprise compact>
          <div className="companion-island">
            <NailongCompanion pose="hello" interactive autoplay priority className="login-companion" />
          </div>
        </BirthdaySurprise>
        <div className="entry-glass">
          <h1>欢迎回家<Heart aria-hidden="true" /></h1>
          <Flash error={error} />
          {configured ? (
            <form action={loginAction} className="space-y-5">
              <div className="login-fields">
                <label htmlFor="login-email">邮箱</label>
                <GlassInput id="login-email" type="email" name="email" autoComplete="email" required placeholder="请输入邮箱" size="lg" start={<Mail />} className="w-full" clearLabel="清空邮箱" />
              </div>
              <PasswordField />
              <SubmitButton className="w-full" pendingText="正在开门…">进入小屋 <ArrowRight /></SubmitButton>
            </form>
          ) : (
            <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5 text-sm leading-7 text-amber-900">
              <p className="font-bold">项目代码已经准备好，Supabase 还没有连接。</p>
              <p className="mt-1">请复制 <code className="rounded bg-white px-1.5 py-0.5">.env.example</code> 为 <code className="rounded bg-white px-1.5 py-0.5">.env.local</code> 并填写项目 URL 与 anon key，具体步骤见 README。</p>
            </div>
          )}
          <div className="entry-private"><ShieldCheck />仅限我们两人访问 <UpdateNotice /></div>
        </div>
      </section>
    </main>
  );
}

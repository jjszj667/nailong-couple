"use client";

import { useState } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { GlassInput } from "@/components/liquid-glass/glass-input";

export function PasswordField() {
  const [visible, setVisible] = useState(false);
  return (
    <div className="login-fields">
      <label htmlFor="login-password">密码</label>
      <GlassInput id="login-password" type={visible ? "text" : "password"} name="password"
        autoComplete="current-password" required minLength={6} placeholder="请输入密码" size="lg"
        start={<LockKeyhole />} clearable={false} className="w-full" inputClassName="pr-8" />
      <button className="password-toggle" type="button" aria-label={visible ? "隐藏密码" : "显示密码"}
        onClick={() => setVisible(value => !value)}>
        {visible ? <EyeOff /> : <Eye />}
      </button>
    </div>
  );
}

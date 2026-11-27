type LoginError = { code?: string; status?: number; message: string };

export function loginErrorMessage(error: LoginError) {
  if (error.status === 429 || error.code === "over_request_rate_limit")
    return "登录尝试过于频繁，请稍后再试。";
  if (error.code === "invalid_credentials" || error.message === "Invalid login credentials")
    return "邮箱或密码不正确，请再试一次。";
  if (error.code === "email_not_confirmed")
    return "请先在邮箱中完成验证，再登录小屋。";
  if (error.status === 0 || (error.status !== undefined && error.status >= 500))
    return "小屋的登录服务暂时连不上，请稍后再试。";
  return "暂时无法完成登录，请联系小屋管理员检查登录服务。";
}

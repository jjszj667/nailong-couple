import assert from "node:assert/strict";
import test from "node:test";
import { loginErrorMessage } from "../lib/login-error.ts";

test("only a rejected credential pair gets the password prompt", () => {
  const invalid = loginErrorMessage({ code: "invalid_credentials", status: 400, message: "" });
  assert.match(invalid, /密码不正确/);
  assert.equal(loginErrorMessage({ status: 400, message: "Invalid login credentials" }), invalid);
  for (const status of [0, 502, 540]) {
    assert.match(loginErrorMessage({ status, message: "fetch failed" }), /暂时连不上/);
  }
  assert.match(loginErrorMessage({ status: 401, message: "Invalid API key" }), /检查登录服务/);
  assert.match(loginErrorMessage({ status: 429, message: "" }), /频繁/);
  assert.match(loginErrorMessage({ code: "email_not_confirmed", message: "" }), /验证/);
});

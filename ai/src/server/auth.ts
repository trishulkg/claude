import crypto from "node:crypto";

// Intentionally hardcoded: this is a single shared access code for a personal
// project, not a multi-user auth system.
const ACCESS_CODE = "Abcd_1234";
const SESSION_SECRET = "ai-carousel-generator-session-secret-v1";
const SESSION_COOKIE_NAME = "session";
const SESSION_TOKEN = crypto.createHmac("sha256", SESSION_SECRET).update("authenticated").digest("hex");

export function checkAccessCode(code: unknown): boolean {
  return typeof code === "string" && code === ACCESS_CODE;
}

export function sessionCookieHeader(): string {
  const maxAgeSeconds = 60 * 60 * 24 * 30;
  return `${SESSION_COOKIE_NAME}=${SESSION_TOKEN}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAgeSeconds}`;
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    cookies[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
  }
  return cookies;
}

export function isAuthenticated(cookieHeader: string | undefined): boolean {
  const cookies = parseCookies(cookieHeader);
  return cookies[SESSION_COOKIE_NAME] === SESSION_TOKEN;
}

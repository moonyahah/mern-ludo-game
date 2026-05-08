import type { Request } from "express";

export const AUTH_COOKIE_NAME = "auth_token";

export function getCookieFromHeader(header: string | undefined, name: string): string | null {
  if (!header) return null;
  const parts = header.split(";").map((p) => p.trim());
  for (const part of parts) {
    if (!part) continue;
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = decodeURIComponent(part.slice(0, idx));
    if (key !== name) continue;
    return decodeURIComponent(part.slice(idx + 1));
  }
  return null;
}

export function getCookie(req: Request, name: string): string | null {
  return getCookieFromHeader(req.headers.cookie, name);
}

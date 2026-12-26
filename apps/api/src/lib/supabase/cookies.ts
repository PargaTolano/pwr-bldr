// The five cookies of feature 008 (data-model.md). All are httpOnly and signed with SESSION_SECRET.
import { createHmac, timingSafeEqual } from "node:crypto";
import type { CookieOptions, Request, Response } from "express";
import { appUrl } from "../appUrl";

const DAY = 24 * 60 * 60;
/** Seconds each cookie lives at most. */
export const COOKIES = {
  pb_access: 7 * DAY,
  pb_refresh: 7 * DAY,
  pb_recovery: 60 * 60,
  pb_google: 10 * 60,
  pb_confirm: 5 * 60,
} as const;
export type CookieName = keyof typeof COOKIES;

const options = (): CookieOptions => ({
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production" || appUrl().startsWith("https:"),
  path: "/api",
});

const sign = (name: string, body: string) =>
  createHmac("sha256", process.env.SESSION_SECRET as string).update(`${name}.${body}`).digest("base64url");

/** `maxAge` in seconds; the value carries its own end, so an edited browser clock changes nothing. */
export function setCookie(res: Response, name: CookieName, data: unknown, maxAge: number = COOKIES[name]) {
  const body = Buffer.from(JSON.stringify({ d: data, e: Date.now() + maxAge * 1000 })).toString("base64url");
  res.cookie(name, `${body}.${sign(name, body)}`, { ...options(), maxAge: maxAge * 1000 });
}

export function readCookie<T>(req: Request, name: CookieName): T | null {
  const header = req.headers.cookie ?? "";
  const raw = header
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
  if (!raw) return null;
  const [body, mac] = decodeURIComponent(raw).split(".");
  if (!body || !mac) return null;
  const want = Buffer.from(sign(name, body));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  const { d, e } = JSON.parse(Buffer.from(body, "base64url").toString()) as { d: T; e: number };
  return e > Date.now() ? d : null;
}

export const clearCookie = (res: Response, name: CookieName) => res.clearCookie(name, options());

export interface Tokens {
  access: string;
  refresh: string;
}

export function setSessionCookies(res: Response, tokens: Tokens) {
  setCookie(res, "pb_access", tokens.access);
  setCookie(res, "pb_refresh", tokens.refresh);
}

export function readSessionCookies(req: Request): Tokens | null {
  const access = readCookie<string>(req, "pb_access");
  const refresh = readCookie<string>(req, "pb_refresh");
  return access && refresh ? { access, refresh } : null;
}

export function clearSessionCookies(res: Response) {
  clearCookie(res, "pb_access");
  clearCookie(res, "pb_refresh");
}

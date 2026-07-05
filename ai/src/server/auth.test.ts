import { describe, it, expect } from "vitest";
import { checkAccessCode, sessionCookieHeader, parseCookies, isAuthenticated } from "./auth";

describe("checkAccessCode", () => {
  it("accepts the correct code", () => {
    expect(checkAccessCode("Abcd_1234")).toBe(true);
  });

  it("rejects wrong or missing codes", () => {
    expect(checkAccessCode("wrong")).toBe(false);
    expect(checkAccessCode(undefined)).toBe(false);
    expect(checkAccessCode(1234)).toBe(false);
  });
});

describe("parseCookies", () => {
  it("parses multiple cookies", () => {
    expect(parseCookies("a=1; b=2")).toEqual({ a: "1", b: "2" });
  });

  it("handles undefined header", () => {
    expect(parseCookies(undefined)).toEqual({});
  });
});

describe("session cookie roundtrip", () => {
  it("a freshly issued cookie authenticates", () => {
    const setCookie = sessionCookieHeader();
    const cookiePair = setCookie.split(";")[0];
    expect(isAuthenticated(cookiePair)).toBe(true);
  });

  it("an unrelated cookie does not authenticate", () => {
    expect(isAuthenticated("session=bogus")).toBe(false);
    expect(isAuthenticated(undefined)).toBe(false);
  });
});

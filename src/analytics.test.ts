import { afterEach, describe, expect, it, vi } from "vitest";

let status: "granted" | "denied" | "pending" = "pending";
const init = vi.fn();
const capture = vi.fn();
const clear = vi.fn();
const opt_in_capturing = vi.fn(() => {
  status = "granted";
});
const opt_out_capturing = vi.fn(() => {
  status = "denied";
});
vi.mock("posthog-js", () => ({
  default: {
    init,
    capture,
    opt_in_capturing,
    opt_out_capturing,
    get_explicit_consent_status: () => status,
    persistence: { clear },
  },
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.clearAllMocks();
  status = "pending";
});

describe("analytics", () => {
  it("does nothing without a key", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "");
    const a = await import("./analytics");
    a.track("x");
    await a.initAnalytics();
    expect(init).not.toHaveBeenCalled();
    expect(capture).not.toHaveBeenCalled();
    expect(a.getConsent()).toBeUndefined();
    a.setConsent(true);
    expect(opt_in_capturing).not.toHaveBeenCalled();
  });

  it("initializes PostHog with a consent banner on the EU host and sends queued events", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    const a = await import("./analytics");
    a.track("early", { n: 1 });
    await a.initAnalytics();
    expect(init).toHaveBeenCalledWith(
      "phc_test",
      expect.objectContaining({
        api_host: "https://eu.i.posthog.com",
        cookieless_mode: "on_reject",
        opt_out_capturing_persistence_type: "cookie",
        consent_persistence_name: a.CONSENT_COOKIE,
        cross_subdomain_cookie: true,
        autocapture: false,
        disable_session_recording: true,
      }),
    );
    expect(capture).toHaveBeenCalledWith("early", { n: 1 });
    a.track("late");
    expect(capture).toHaveBeenLastCalledWith("late", undefined);
  });

  it("uses a custom host", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    vi.stubEnv("VITE_POSTHOG_HOST", "https://ph.example.com");
    const a = await import("./analytics");
    await a.initAnalytics();
    expect(init.mock.calls[0][1].api_host).toBe("https://ph.example.com");
  });

  it("stores the consent choice and tells the listeners", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    const a = await import("./analytics");
    await a.initAnalytics();
    const seen: string[] = [];
    const off = a.onConsentChange((c) => seen.push(c));
    expect(a.getConsent()).toBe("pending");
    a.setConsent(true);
    expect(opt_in_capturing).toHaveBeenCalled();
    a.setConsent(false);
    expect(opt_out_capturing).toHaveBeenCalled();
    expect(clear).toHaveBeenCalled();
    off();
    a.setConsent(true);
    expect(seen).toEqual(["granted", "denied"]);
  });
});

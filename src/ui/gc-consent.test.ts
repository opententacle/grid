import { afterEach, describe, expect, it, vi } from "vitest";

const state = { consent: "pending" as "granted" | "denied" | "pending" | undefined };
const setConsent = vi.fn();
vi.mock("../analytics", () => ({ getConsent: () => state.consent, setConsent }));

const { showConsentBanner, showConsentBannerIfPending } = await import("./gc-consent");

async function banner() {
  const el = document.querySelector("gc-consent") as HTMLElement & {
    updateComplete: Promise<void>;
  };
  await el.updateComplete;
  return el;
}

afterEach(() => {
  document.body.innerHTML = "";
  state.consent = "pending";
  setConsent.mockClear();
});

describe("gc-consent", () => {
  it("shows the banner only when no choice is stored", () => {
    state.consent = "granted";
    showConsentBannerIfPending();
    expect(document.querySelector("gc-consent")).toBeNull();
    state.consent = "pending";
    showConsentBannerIfPending();
    showConsentBannerIfPending();
    expect(document.querySelectorAll("gc-consent")).toHaveLength(1);
  });

  it("does not show the banner while analytics is off", () => {
    state.consent = undefined;
    showConsentBanner();
    expect(document.querySelector("gc-consent")).toBeNull();
  });

  it.each([
    [0, false],
    [1, true],
  ])("button %i stores consent %s and closes the banner", async (index, granted) => {
    showConsentBanner();
    const el = await banner();
    const buttons = el.shadowRoot?.querySelectorAll("button") ?? [];
    expect(buttons).toHaveLength(2);
    (buttons[index] as HTMLButtonElement).click();
    expect(setConsent).toHaveBeenCalledWith(granted);
    expect(document.querySelector("gc-consent")).toBeNull();
  });

  it("links to the privacy notice", async () => {
    showConsentBanner();
    const el = await banner();
    expect(el.shadowRoot?.querySelector("a")?.getAttribute("href")).toBe("./datenschutz.html");
  });
});

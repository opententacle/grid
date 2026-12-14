import { css, html } from "lit";
import { getConsent, setConsent } from "../analytics";
import { t } from "../i18n/i18n";
import { BaseElement, define, sharedStyles } from "./base";

/**
 * Consent banner for PostHog. "Accept" and "Reject" have the same weight (no dark pattern).
 * Shown when no choice is stored, and again from "Cookie settings" in the footer.
 */
export class GcConsent extends BaseElement {
  static styles = [
    sharedStyles,
    css`
      :host {
        position: fixed;
        inset: auto 0 0 0;
        z-index: 1000;
        display: flex;
        justify-content: center;
        padding: 12px;
        pointer-events: none;
      }
      .card {
        pointer-events: auto;
        max-width: 720px;
        width: 100%;
        box-shadow: 0 8px 32px rgba(14, 21, 37, 0.18);
      }
      h2 {
        font-size: 1rem;
        margin-bottom: 6px;
      }
      p {
        margin: 0 0 14px;
        font-size: 0.9rem;
        line-height: 1.5;
        color: var(--text-2);
      }
      a {
        color: var(--accent);
      }
      .actions {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .actions .btn {
        min-width: 140px;
        justify-content: center;
      }
    `,
  ];

  private choose(granted: boolean) {
    setConsent(granted);
    this.remove();
  }

  render() {
    return html`<section class="card" role="dialog" aria-labelledby="consent-title" aria-describedby="consent-text">
      <h2 id="consent-title">${t("consent.title")}</h2>
      <p id="consent-text">
        ${t("consent.text")}
        <a href="./datenschutz.html">${t("consent.more")}</a>
      </p>
      <div class="actions">
        <button class="btn primary" @click=${() => this.choose(false)}>${t("consent.reject")}</button>
        <button class="btn primary" @click=${() => this.choose(true)}>${t("consent.accept")}</button>
      </div>
    </section>`;
  }
}

define("gc-consent", GcConsent);

/** Shows the banner (once). Does nothing while analytics is off. */
export function showConsentBanner(): void {
  if (getConsent() === undefined || document.querySelector("gc-consent")) return;
  document.body.append(document.createElement("gc-consent"));
}

/** Shows the banner when the visitor has not chosen yet. */
export function showConsentBannerIfPending(): void {
  if (getConsent() === "pending") showConsentBanner();
}

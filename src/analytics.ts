import type { PostHog } from "posthog-js";

type Props = Record<string, string | number | boolean>;
export type Consent = "granted" | "denied" | "pending";

/**
 * Name of the consent cookie. It is shared with opententacle.com (same PostHog project,
 * cookie on `.opententacle.com`), so one choice applies to all OpenTentacle sites.
 */
export const CONSENT_COOKIE = "ot_consent";

let client: PostHog | undefined;
const queue: [string, Props | undefined][] = [];
const listeners = new Set<(c: Consent) => void>();

/**
 * PostHog (EU) with a consent banner (`cookieless_mode: "on_reject"`):
 * - pending: PostHog sends nothing and stores nothing.
 * - granted: cookie-based tracking; the anonymous ID is shared across *.opententacle.com.
 * - denied: cookieless counting (server-side hash, nothing stored on the device).
 * No autocapture, no session recording. Without VITE_POSTHOG_KEY analytics stays off.
 */
export async function initAnalytics(): Promise<void> {
  const key = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
  if (!key) return;
  const host =
    (import.meta.env.VITE_POSTHOG_HOST as string | undefined) || "https://eu.i.posthog.com";
  const { default: posthog } = await import("posthog-js");
  posthog.init(key, {
    api_host: host,
    cookieless_mode: "on_reject",
    persistence: "localStorage+cookie",
    cross_subdomain_cookie: true,
    cookieWinsOnConflict: true,
    opt_out_capturing_persistence_type: "cookie",
    consent_persistence_name: CONSENT_COOKIE,
    autocapture: false,
    capture_pageview: true,
    capture_pageleave: false,
    disable_session_recording: true,
    disable_surveys: true,
    // No remote config / feature flag calls, so nothing reaches PostHog before consent.
    advanced_disable_flags: true,
    ip: false,
    person_profiles: "identified_only",
    mask_all_text: true,
    mask_all_element_attributes: true,
  } as Parameters<typeof posthog.init>[1]);
  client = posthog;
  for (const [e, p] of queue.splice(0)) client.capture(e, p);
}

export function track(event: string, props?: Props): void {
  if (client) client.capture(event, props);
  else if (queue.length < 50) queue.push([event, props]);
}

/** Consent state; `undefined` while analytics is off (no key) or not loaded yet. */
export function getConsent(): Consent | undefined {
  return client?.get_explicit_consent_status();
}

export function setConsent(granted: boolean): void {
  if (!client) return;
  if (granted) {
    client.opt_in_capturing();
  } else {
    client.opt_out_capturing();
    // Remove the ID of an earlier "accept" from this device.
    client.persistence?.clear();
    try {
      for (const k of Object.keys(sessionStorage))
        if (k.startsWith("ph_")) sessionStorage.removeItem(k);
    } catch {
      // storage blocked: nothing to remove
    }
  }
  const state = client.get_explicit_consent_status();
  for (const l of listeners) l(state);
}

export function onConsentChange(fn: (c: Consent) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

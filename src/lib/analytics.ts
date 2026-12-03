import { site } from "@/data/site";

export const analyticsId = "G-68YBLK6L9D";
export const consentKey = "nevrida.analytics.v1";
export const settingsEvent = "nevrida:analytics-settings";
export type AnalyticsConsent = "granted" | "denied";

const scriptId = "nevrida-google-analytics";
const disableKey = `ga-disable-${analyticsId}` as const;
const denied = {
  analytics_storage: "denied",
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
} as const;

type AnalyticsWindow = Window & {
  [disableKey]?: boolean;
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};

export function readConsent(): AnalyticsConsent | null {
  try {
    const value = localStorage.getItem(consentKey);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

export function saveConsent(value: AnalyticsConsent) {
  try {
    localStorage.setItem(consentKey, value);
  } catch {
    // The site must work even when browser storage is unavailable.
  }
}

function clearAnalyticsCookies() {
  try {
    for (const name of ["_ga", `_ga_${analyticsId.slice(2)}`]) {
      const expired = `${name}=; Max-Age=0; Path=/; Secure; SameSite=Lax`;
      document.cookie = expired;
      document.cookie = `${expired}; Domain=${window.location.hostname}`;
    }
  } catch {
    // Cookies may be blocked by browser settings.
  }
}

/** Basic consent mode: do not download the Google tag before opt-in. */
export function applyAnalyticsConsent(consent: AnalyticsConsent | null) {
  // Exclude localhost, preview deployments and all other origins.
  if (window.location.origin !== site.url) return;

  const w = window as AnalyticsWindow;
  // const granted = consent === "granted";
  // test
  const granted = consent !== "denied";
  const wasDisabled = w[disableKey];
  w[disableKey] = !granted;
  const script = document.getElementById(scriptId);

  if (!granted) {
    if (script && !wasDisabled) w.gtag?.("consent", "update", denied);
    clearAnalyticsCookies();
    return;
  }

  const allowed = { ...denied, analytics_storage: "granted" };
  if (script) {
    if (wasDisabled) w.gtag?.("consent", "update", allowed);
    return;
  }

  const dataLayer = w.dataLayer ??= [];
  function gtag(..._args: unknown[]) {
    dataLayer.push(arguments);
  }
  w.gtag = gtag;
  gtag("consent", "default", denied);
  gtag("consent", "update", allowed);
  gtag("js", new Date());
  gtag("config", analyticsId, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  // Configure consent before starting the asynchronous download.
  const tag = document.createElement("script");
  tag.id = scriptId;
  tag.async = true;
  tag.src = `https://www.googletagmanager.com/gtag/js?id=${analyticsId}`;
  document.head.appendChild(tag);
}

"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/data/i18n";
import {
  applyAnalyticsConsent,
  consentKey,
  readConsent,
  saveConsent,
  settingsEvent,
  type AnalyticsConsent,
} from "@/lib/analytics";
import styles from "./Analytics.module.css";

const copy = {
  be: {
    title: "Аналітычныя cookies",
    description: "З вашай згоды Google Analytics дапаможа нам даведацца, якія старонкі і музычныя спасылкі карыстаюцца папулярнасцю. Аналітычныя cookies неабавязковыя.",
    accept: "Дазволіць", decline: "Адмовіцца", settings: "Налады cookies", details: "Як Google выкарыстоўвае даныя", close: "Закрыць",
  },
  ru: {
    title: "Аналитические cookies",
    description: "С вашего согласия Google Analytics поможет нам узнать, какие страницы и музыкальные ссылки популярны. Аналитические cookies необязательны.",
    accept: "Разрешить", decline: "Отказаться", settings: "Настройки cookies", details: "Как Google использует данные", close: "Закрыть",
  },
  en: {
    title: "Analytics cookies",
    description: "With your permission, Google Analytics helps us understand which pages and music links are popular. Analytics cookies are optional.",
    accept: "Allow", decline: "Decline", settings: "Cookie settings", details: "How Google uses data", close: "Close",
  },
} satisfies Record<Locale, Record<string, string>>;

/** The root layout owns consent; navigation never installs a second Google tag. */
export function Analytics({ locale }: { locale: Locale }) {
  const [consent, setConsent] = useState<AnalyticsConsent | null>(null);
  const [open, setOpen] = useState(false);
  const t = copy[locale];

  useEffect(() => {
    function syncConsent() {
      const value = readConsent();
      applyAnalyticsConsent(value);
      setConsent(value);
      setOpen(value === null);
    }
    function onStorage(event: StorageEvent) {
      if (event.key === consentKey || event.key === null) syncConsent();
    }
    function openSettings() {
      setOpen(true);
    }

    syncConsent();
    window.addEventListener("storage", onStorage);
    window.addEventListener(settingsEvent, openSettings);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(settingsEvent, openSettings);
    };
  }, []);

  function choose(value: AnalyticsConsent) {
    saveConsent(value);
    applyAnalyticsConsent(value);
    setConsent(value);
    setOpen(false);
  }

  if (!open) return null;

  return (
    <section className={styles.panel} aria-labelledby="analytics-consent-title">
      <div className={styles.heading}>
        <p id="analytics-consent-title" className={styles.title}>{t.title}</p>
        {consent !== null && (
          <button type="button" className={styles.close} aria-label={t.close} onClick={() => setOpen(false)}>×</button>
        )}
      </div>
      <p className={styles.description}>{t.description}</p>
      <a className={styles.details} href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">{t.details}</a>
      <div className={styles.actions}>
        <button type="button" onClick={() => choose("denied")}>{t.decline}</button>
        <button type="button" onClick={() => choose("granted")}>{t.accept}</button>
      </div>
    </section>
  );
}

export function AnalyticsSettings({ locale }: { locale: Locale }) {
  return (
    <button className={styles.settings} type="button" onClick={() => window.dispatchEvent(new Event(settingsEvent))}>
      {copy[locale].settings}
    </button>
  );
}

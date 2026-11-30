import { languageLabels, locales, messages, pathFor, type Locale } from "@/data/i18n";
import styles from "./SiteHeader.module.scss";

/** Shared native language disclosure. Each destination is a real localized URL. */
export function LanguageSwitcher({ locale, slug, mobile = false }: { locale: Locale; slug?: string; mobile?: boolean }) {
  // The expanded Russian desktop reference shows EN first, then BE.
  const order = ["en", "ru", "be"] as const satisfies readonly Locale[];
  return (
    <details className={`${styles.language}${mobile ? ` ${styles.languageMobile}` : ""}`}>
      <summary aria-label={`${messages[locale].accessibility.languages}: ${languageLabels[locale]}`}>
        <span>{languageLabels[locale]}</span>
        <svg width="6" height="6" viewBox="0 0 6 6" fill="currentColor" aria-hidden="true" focusable="false"><path d="M0 1.5h6L3 5.5Z" /></svg>
      </summary>
      <div className={styles.options} role="group" aria-label={messages[locale].accessibility.languages}>
        {order.filter(candidate => candidate !== locale && locales.includes(candidate)).map(candidate => (
          <a key={candidate} href={pathFor(candidate, slug)} hrefLang={candidate} lang={candidate}>{languageLabels[candidate]}</a>
        ))}
      </div>
    </details>
  );
}

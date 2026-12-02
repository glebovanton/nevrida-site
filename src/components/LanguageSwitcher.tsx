import { useId } from "react";
import { languageLabels, locales, messages, pathFor, type Locale } from "@/data/i18n";
import styles from "./SiteHeader.module.scss";

type Props = {
  locale: Locale;
  slug?: string;
  mobile?: boolean;
  open: boolean;
  onToggle: () => void;
};

/** Shared controlled language disclosure. Each destination is a real localized URL. */
export function LanguageSwitcher({ locale, slug, mobile = false, open, onToggle }: Props) {
  const optionsId = useId();
  const order = ["en", "ru", "be"] as const satisfies readonly Locale[];
  return (
    <div className={`${styles.language}${mobile ? ` ${styles.languageMobile}` : ""}`}>
      <button type="button" className={styles.languageToggle} onClick={onToggle}
        aria-label={`${messages[locale].accessibility.languages}: ${languageLabels[locale]}`} aria-expanded={open} aria-controls={optionsId}>
        <span>{languageLabels[locale]}</span>
        <svg width="6" height="6" viewBox="0 0 6 6" fill="currentColor" aria-hidden="true" focusable="false"><path d="M0 1.5h6L3 5.5Z" /></svg>
      </button>
      <div id={optionsId} className={styles.options} role="group" aria-label={messages[locale].accessibility.languages} hidden={!open}>
        {order.filter(candidate => candidate !== locale && locales.includes(candidate)).map(candidate => (
          <a key={candidate} href={pathFor(candidate, slug)} hrefLang={candidate} lang={candidate}>{languageLabels[candidate]}</a>
        ))}
      </div>
    </div>
  );
}

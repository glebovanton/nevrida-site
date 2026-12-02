"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type MouseEvent, type KeyboardEvent } from "react";
import { messages, pathFor, type Locale } from "@/data/i18n";
import { Brand } from "./Brand";
import { LanguageSwitcher } from "./LanguageSwitcher";
import styles from "./SiteHeader.module.scss";

type Disclosure = "desktop-language" | "mobile-menu" | "mobile-language" | null;

export function SiteHeader({ locale, slug, figmaAssets = false }: { locale: Locale; slug?: string; figmaAssets?: boolean }) {
  const t = messages[locale];
  const header = useRef<HTMLElement>(null);
  const panelId = useId();
  const [open, setOpen] = useState<Disclosure>(null);
  const mobileOpen = open === "mobile-menu" || open === "mobile-language";
  const menu = [
    { id: "tales", label: t.navigation.tales, href: pathFor(locale, "nevrida1"), current: slug === "nevrida1" },
    { id: "about", label: t.navigation.about, href: pathFor(locale, "nevrida2"), current: slug === "nevrida2" },
    { id: "rider", label: t.navigation.rider, href: pathFor(locale, "rider"), current: slug === "rider" },
    { id: "contacts", label: t.navigation.contacts, href: "#contacts", current: false },
  ];

  // Dismiss only after click, never on pointerdown: a touch can become a scroll.
  // One state keeps the mobile panel and both language controls in sync.
  useEffect(() => {
    const root = header.current;
    if (!root) return;
    const closeAll = () => setOpen(null);
    const onOutside = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      setOpen(previous => {
        if (!root.contains(target)) return null;
        if (previous === "desktop-language" && !target.closest(`.${styles.language}`)) return null;
        if ((previous === "mobile-menu" || previous === "mobile-language") && !target.closest(`.${styles.mobile}`)) return null;
        if (previous === "mobile-language" && !target.closest(`.${styles.languageMobile}`)) return "mobile-menu";
        return previous;
      });
    };
    const breakpoint = window.matchMedia("(max-width: 899px)");
    document.addEventListener("click", onOutside);
    document.addEventListener("focusin", onOutside);
    if (typeof breakpoint.addEventListener === "function") breakpoint.addEventListener("change", closeAll);
    else breakpoint.addListener(closeAll);
    closeAll();
    return () => {
      document.removeEventListener("click", onOutside);
      document.removeEventListener("focusin", onOutside);
      if (typeof breakpoint.removeEventListener === "function") breakpoint.removeEventListener("change", closeAll);
      else breakpoint.removeListener(closeAll);
    };
  }, [locale, slug]);

  function onLink(event: MouseEvent<HTMLElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (event.target instanceof Element && event.target.closest("a[href]")) setOpen(null);
  }
  function onEscape(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Escape" || open === null) return;
    event.preventDefault();
    const root = event.currentTarget;
    const selector = open === "mobile-language"
      ? `.${styles.languageMobile} > button`
      : open === "desktop-language" ? `.${styles.desktop} .${styles.language} > button` : `.${styles.toggle}`;
    setOpen(open === "mobile-language" ? "mobile-menu" : null);
    root.querySelector<HTMLButtonElement>(selector)?.focus();
  }

  return (
    <header className={`site-header ${styles.header}`} ref={header} onClick={onLink} onKeyDown={onEscape}>
      <a className="skip-link" href="#main">{t.accessibility.skip}</a>
      <Brand locale={locale} figmaAssets={figmaAssets} />
      <div className={styles.desktop}>
        <nav className={styles.desktopNav} aria-label={t.accessibility.menu}>
          {menu.map(({ id, href, label, current }) => (
            <Link key={id} href={href} aria-current={current ? "page" : undefined}>{label}</Link>
          ))}
        </nav>
        <LanguageSwitcher locale={locale} slug={slug} open={open === "desktop-language"}
          onToggle={() => setOpen(previous => previous === "desktop-language" ? null : "desktop-language")} />
      </div>
      <div className={styles.mobile}>
        <button type="button" aria-label={t.accessibility.menu} aria-expanded={mobileOpen} aria-controls={panelId}
          className={styles.toggle} onClick={() => setOpen(previous => previous === "mobile-menu" || previous === "mobile-language" ? null : "mobile-menu")}>
          <svg width="39" height="26" viewBox="0 0 39 26" fill="none" aria-hidden="true" focusable="false">
            {mobileOpen
              ? <path d="m8 2 23 22M31 2 8 24" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              : <path d="M1 1h37M1 13h37M1 25h37" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />}
          </svg>
        </button>
        <nav id={panelId} className={styles.panel} aria-label={t.accessibility.menu} hidden={!mobileOpen}>
          {menu.map(({ id, href, label, current }, i) => (
            <Link href={href} key={id} aria-current={current ? "page" : undefined}>
              <span className={styles.number} aria-hidden="true">0{i + 1}</span>{label}
            </Link>
          ))}
          <LanguageSwitcher locale={locale} slug={slug} mobile open={open === "mobile-language"}
            onToggle={() => setOpen(previous => previous === "mobile-language" ? "mobile-menu" : "mobile-language")} />
          <div className={styles.copyright}>{t.footer.copyright}</div>
        </nav>
      </div>
    </header>
  );
}

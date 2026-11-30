"use client";

import Link from "next/link";
import { useEffect, useRef, type MouseEvent, type KeyboardEvent } from "react";
import { messages, pathFor, type Locale } from "@/data/i18n";
import { Brand } from "./Brand";
import { LanguageSwitcher } from "./LanguageSwitcher";
import styles from "./SiteHeader.module.scss";

export function SiteHeader({ locale, slug, figmaAssets = false }: { locale: Locale; slug?: string; figmaAssets?: boolean }) {
  const t = messages[locale];
  const header = useRef<HTMLElement>(null);
  const menu = [
    { id: "tales", label: t.navigation.tales, href: pathFor(locale, "nevrida1"), current: slug === "nevrida1" },
    { id: "about", label: t.navigation.about, href: pathFor(locale, "nevrida2"), current: slug === "nevrida2" },
    { id: "rider", label: t.navigation.rider, href: pathFor(locale, "rider"), current: slug === "rider" },
    { id: "contacts", label: t.navigation.contacts, href: "#contacts", current: false },
  ];

  // Native disclosures work without hydration. These enhancements close them
  // on navigation, outside click, Escape and a change of responsive layout.
  useEffect(() => {
    const root = header.current;
    if (!root) return;
    const closeAll = () => root.querySelectorAll<HTMLDetailsElement>("details[open]").forEach(item => { item.open = false; });
    const onOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.contains(event.target)) closeAll();
      else if (event.target instanceof Element) {
        root.querySelectorAll<HTMLDetailsElement>("details[open]").forEach(item => {
          if (item.classList.contains(styles.language) && !item.contains(event.target as Node)) item.open = false;
        });
      }
    };
    const breakpoint = window.matchMedia("(max-width: 899px)");
    document.addEventListener("pointerdown", onOutside);
    breakpoint.addEventListener("change", closeAll);
    closeAll();
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      breakpoint.removeEventListener("change", closeAll);
    };
  }, [locale, slug]);

  function onLink(event: MouseEvent<HTMLElement>) {
    if (event.target instanceof Element && event.target.closest("a[href]")) {
      event.currentTarget.querySelectorAll<HTMLDetailsElement>("details[open]").forEach(item => { item.open = false; });
    }
  }
  function onEscape(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Escape") return;
    const open = Array.from(event.currentTarget.querySelectorAll<HTMLDetailsElement>("details[open]")).filter(item => item.getClientRects().length > 0);
    const last = open.at(-1);
    if (!last) return;
    event.preventDefault();
    last.open = false;
    last.querySelector<HTMLElement>("summary")?.focus();
  }

  return (
    <header className={`site-header ${styles.header}`} ref={header} onClickCapture={onLink} onKeyDown={onEscape}>
      <a className="skip-link" href="#main">{t.accessibility.skip}</a>
      <Brand locale={locale} figmaAssets={figmaAssets} />
      <div className={styles.desktop}>
        <nav className={styles.desktopNav} aria-label={t.accessibility.menu}>
          {menu.map(({ id, href, label, current }) => (
            <Link key={id} href={href} aria-current={current ? "page" : undefined}>{label}</Link>
          ))}
        </nav>
        <LanguageSwitcher locale={locale} slug={slug} />
      </div>
      <details className={styles.mobile} onToggle={event => {
        if (!event.currentTarget.open) event.currentTarget.querySelectorAll<HTMLDetailsElement>("details[open]").forEach(item => { item.open = false; });
      }}>
        <summary aria-label={t.accessibility.menu} className={styles.toggle}>
          <svg width="39" height="26" viewBox="0 0 39 26" fill="none" aria-hidden="true" focusable="false">
            <path d="M1 1h37M1 13h37M1 25h37" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <svg width="39" height="26" viewBox="0 0 39 26" fill="none" aria-hidden="true" focusable="false">
            <path d="m8 2 23 22M31 2 8 24" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </summary>
        <nav className={styles.panel} aria-label={t.accessibility.menu}>
          {menu.map(({ id, href, label, current }, i) => (
            <Link href={href} key={id} aria-current={current ? "page" : undefined}>
              <span className={styles.number} aria-hidden="true">0{i + 1}</span>{label}
            </Link>
          ))}
          <LanguageSwitcher locale={locale} slug={slug} mobile />
          <div className={styles.copyright}>{t.footer.copyright}</div>
        </nav>
      </details>
    </header>
  );
}

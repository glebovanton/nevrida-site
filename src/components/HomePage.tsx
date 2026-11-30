import Link from "next/link";
import type { CSSProperties } from "react";
import { pathFor, type Locale } from "@/data/i18n";
import { homeCopy } from "@/data/home";
import { pages } from "@/data/pages";
import { streaming } from "@/data/streaming";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { ArrowUpRight } from "./ArrowUpRight";
import styles from "./HomePage.module.scss";

const art = "/figma/home-v2";
const iconRoot = "/figma/svg";

// Each source SVG is the original Figma group (icon + outlined label).
// Display its icon region only; the translated label is live HTML, not a path.
const platformArt = {
  youtube: { file: "home-youtube.svg", width: 184, x: 47.2, size: 93.6, mobileOrder: 1 },
  yandex: { file: "home-yandex.svg", width: 190, x: 48, size: 93.6, mobileOrder: 2 },
  apple: { file: "home-apple.svg", width: 184, x: 44.7, size: 93.6, mobileOrder: 4 },
  spotify: { file: "home-spotify.svg", width: 184, x: 44.6, size: 93.6, mobileOrder: 3 },
  vk: { file: "home-vk.svg", width: 184, x: 46.3, size: 93.3, mobileOrder: 5 },
  mts: { file: "home-mts.svg", width: 94, x: 0, size: 93.6, mobileOrder: 6 },
} as const satisfies Record<(typeof streaming)[number]["id"], { file: string; width: number; x: number; size: number; mobileOrder: number }>;

type ArtName = "logo" | "polaroids" | "book";

function ResponsiveArt({ name, className, alt, width, height, priority = false }: {
  name: ArtName; className: string; alt: string; width: number; height: number; priority?: boolean;
}) {
  return (
    <picture className={className}>
      <source media="(max-width: 899px)" srcSet={`${art}/${name}-mobile.webp`} />
      <img src={`${art}/${name}-desktop.webp`} alt={alt} width={width} height={height}
        loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined}
        decoding="async" draggable="false" />
    </picture>
  );
}

function Platforms({ locale }: { locale: Locale }) {
  const t = homeCopy[locale];
  return (
    <section className={styles.platforms} aria-labelledby="listen-heading">
      <h2 id="listen-heading">{t.listen}</h2>
      <ul className={styles.platformGrid}>
        {streaming.map(platform => {
          const icon = platformArt[platform.id];
          const crop = {
            "--art-width": `${icon.width / icon.size * 100}%`,
            "--art-offset": `${icon.x / icon.size * 100}%`,
            "--mobile-order": icon.mobileOrder,
          } as CSSProperties;
          return (
            <li key={platform.id} style={crop}>
              <a href={platform.href} target="_blank" rel="noopener noreferrer" className={styles.platform}>
                <span className={styles.platformIcon} aria-hidden="true">
                  <img src={`${iconRoot}/${icon.file}`} alt="" width={icon.width} height={136} loading="lazy" decoding="async" />
                </span>
                <span>{t.platforms[platform.id]}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function HomePage({ locale }: { locale: Locale }) {
  const t = homeCopy[locale];
  const about = pages[locale].band;
  const talesUrl = pathFor(locale, "nevrida1");
  return (
    <div className={styles.page}>
      <div className={styles.canvas}>
        <SiteHeader locale={locale} figmaAssets />
        <main id="main" className={styles.main}>
          <div className={styles.intro}>
            <section className={styles.hero} aria-label="Nevrida">
              <h1 className="visually-hidden">Nevrida</h1>
              <ResponsiveArt name="logo" className={styles.logo} alt="Nevrida" width={726} height={431} priority />
              <p className={styles.genre}>{t.genre}</p>
              <ResponsiveArt name="polaroids" className={styles.photos} alt="" width={589} height={622} priority />
            </section>
            <section className={styles.about} aria-label={about.title}>
              <h2 className={styles.slogan}>
                <span className={styles.sloganMain}>{t.title[0]}<br />{t.title[1]}</span>
                <span className={styles.sloganHand}>
                  {t.line}
                  <svg width="412" height="155" viewBox="0 0 412 155" fill="none" aria-hidden="true" focusable="false">
                    <ellipse cx="206" cy="77.5" rx="199" ry="70" stroke="#ff3300" strokeWidth="6" />
                  </svg>
                </span>
              </h2>
              <div className={styles.aboutCopy}>
                {about.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
                <Link className={styles.textLink} href={pathFor(locale, "nevrida2")}>{t.read}</Link>
              </div>
            </section>
          </div>
          <div className={styles.lower}>
            <section className={styles.book} aria-label={pages[locale].tales.title}>
              <div className={styles.bookVisual}>
                <ResponsiveArt name="book" className={styles.bookImage} alt={pages[locale].tales.title} width={1356} height={637} />
                <Link className={styles.bookLink} href={talesUrl}>
                  <span className={styles.desktopLabel}>{t.project}</span>
                  <span className={styles.mobileLabel}>{t.projectMobile}</span>
                  <ArrowUpRight className={styles.bookArrow} />
                </Link>
              </div>
              <p className={styles.bookSummary}>{t.summary.before}<Link href={talesUrl}>{t.summary.link}</Link>{t.summary.after}</p>
            </section>
            <Platforms locale={locale} />
          </div>
        </main>
        <SiteFooter locale={locale} figmaAssets />
      </div>
    </div>
  );
}

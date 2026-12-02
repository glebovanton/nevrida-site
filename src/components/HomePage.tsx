import Link from "next/link";
import type { CSSProperties } from "react";
import { pathFor, type Locale } from "@/data/i18n";
import { homeCopy } from "@/data/home";
import { pages } from "@/data/pages";
import { streaming } from "@/data/streaming";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { ArrowUpRight } from "./ArrowUpRight";
import { HomeHandwriting } from "./HomeHandwriting";
import { ResponsivePicture } from "./ResponsivePicture";
import styles from "./HomePage.module.scss";

const art = "/figma/home-v2";
const iconRoot = art;

// Each source SVG is the original Figma group (icon + outlined label).
// Display its icon region only; the translated label is live HTML, not a path.
const platformArt = {
  youtube: { file: "platform-youtube.svg", width: 184, x: 47.2, size: 93.6, mobileOrder: 1 },
  yandex: { file: "platform-yandex.svg", width: 190, x: 48, size: 93.6, mobileOrder: 2 },
  apple: { file: "platform-apple.svg", width: 184, x: 44.7, size: 93.6, mobileOrder: 4 },
  spotify: { file: "platform-spotify.svg", width: 184, x: 44.6, size: 93.6, mobileOrder: 3 },
  vk: { file: "platform-vk.svg", width: 184, x: 46.3, size: 93.3, mobileOrder: 5 },
  mts: { file: "platform-mts.svg", width: 94, x: 0, size: 93.6, mobileOrder: 6 },
} as const satisfies Record<(typeof streaming)[number]["id"], { file: string; width: number; x: number; size: number; mobileOrder: number }>;

type ArtName = "logo" | "polaroids" | "book";

const artSizes: Record<ArtName, { desktop: string; mobile: string }> = {
  logo: { desktop: "min(50.42vw, 726px)", mobile: "min(88.89vw, 534px)" },
  polaroids: { desktop: "min(40.91vw, 590px)", mobile: "min(93.89vw, 564px)" },
  book: { desktop: "min(94.17vw, 1356px)", mobile: "min(100.84vw, 605px)" },
};

function ResponsiveArt({ name, className, alt, width, height, priority = false }: {
  name: ArtName; className: string; alt: string; width: number; height: number; priority?: boolean;
}) {
  const sizes = artSizes[name];
  return <ResponsivePicture src={`${art}/${name}-desktop.webp`} mobile={`${art}/${name}-mobile.webp`}
    className={className} alt={alt} width={width} height={height} priority={priority}
    sizes={sizes.desktop} mobileSizes={sizes.mobile} />;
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
  const mobileBreak = "bioMobileBreakAfter" in t ? t.bioMobileBreakAfter : undefined;
  return (
    <div className={styles.page} data-locale={locale}>
      <div className={styles.canvas}>
        <SiteHeader locale={locale} figmaAssets />
        <main id="main" className={styles.main}>
          <div className={styles.intro}>
            <section className={styles.hero} aria-label="Nevrida">
              <h1 className="visually-hidden">Nevrida</h1>
              <ResponsiveArt name="logo" className={styles.logo} alt="Nevrida" width={726} height={431} priority />
              <HomeHandwriting kind="genre" locale={locale} words={t.genre} />
              <ResponsiveArt name="polaroids" className={styles.photos} alt="" width={589} height={622} priority />
            </section>
            <section className={styles.about} aria-label={about.title}>
              <h2 className={styles.slogan}>
                <span className={styles.sloganMain}>{t.title[0]}<br />{t.title[1]}</span>
                <HomeHandwriting kind="slogan" locale={locale} words={t.line} />
                <img className={styles.sloganStroke} src={`${art}/vector-31-stroke.svg`}
                  alt="" aria-hidden="true" draggable="false" width={412} height={157} />
              </h2>
              <div className={styles.aboutCopy}>
                <div className={styles.bio}>
                  {about.paragraphs.map(paragraph => {
                    const index = mobileBreak ? paragraph.indexOf(`${mobileBreak} `) : -1;
                    if (index < 0 || !mobileBreak) return <p key={paragraph}>{paragraph}{" "}</p>;
                    const end = index + mobileBreak.length;
                    return <p key={paragraph}>{paragraph.slice(0, end)}<br className={styles.mobileBioBreak} />{paragraph.slice(end)}{" "}</p>;
                  })}
                </div>
                <Link className={styles.textLink} href={pathFor(locale, "nevrida2")}>{t.read}</Link>
              </div>
            </section>
          </div>
          <div className={styles.lower}>
            <section className={styles.book} aria-label={pages[locale].tales.title}>
              <div className={styles.bookVisual}>
                <Link className={styles.bookArtworkLink} href={talesUrl} aria-label={pages[locale].tales.title}>
                  <ResponsiveArt name="book" className={styles.bookImage} alt="" width={1356} height={637} />
                </Link>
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

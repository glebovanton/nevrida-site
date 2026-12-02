import Link from "next/link";
import type { ReactNode } from "react";
import { pages, talesIntroBreaks } from "@/data/pages";
import { messages, pathFor, type Locale } from "@/data/i18n";
import { songs, type Song } from "@/data/songs";
import { release } from "@/data/streaming";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { ArrowUpRight } from "./ArrowUpRight";
import { ResponsivePicture } from "./ResponsivePicture";
import styles from "./TalesPage.module.scss";

const art = "/figma/tales-v2";

type TalesCopy = (typeof pages)[Locale]["tales"];

// Displayed widths at the 1440px / 360px reference canvases. Use the
// existing art-directed source paths, not a crop of the desktop artwork.
const mobileWidths: Record<string, number> = {
  "hero-desktop": 360, "art-1": 204, "art-2-desktop": 314, "art-3": 360,
  "art-4": 233, "book-left": 158, "book-right": 158, "finale-desktop": 360,
};

function Illustration({ name, mobile, width, height, className, alt = "", priority = false }: {
  name: string; mobile?: string; width: number; height: number; className?: string; alt?: string; priority?: boolean;
}) {
  const desktopWidth = name.startsWith("book-") ? 214 : width;
  const mobileWidth = mobileWidths[name] ?? width;
  return <ResponsivePicture src={`${art}/${name}.webp`} mobile={mobile ? `${art}/${mobile}.webp` : undefined}
    className={className} alt={alt} width={width} height={height} priority={priority}
    sizes={`min(${desktopWidth / 1440 * 100}vw, ${desktopWidth}px)`}
    mobileSizes={`min(${mobileWidth / 360 * 100}vw, ${Math.ceil(mobileWidth / 360 * 600)}px)`} />;
}

function Bookmark({ song, locale, label }: { song: Song; locale: Locale; label: string }) {
  const number = Number(song.number);
  return (
    <Link href={pathFor(locale, song.slug)} className={styles.bookmark}
      aria-label={`${label} №${number}: ${song.title}`} title={song.title}>
      <span className={styles.bookmarkText} aria-hidden="true">
        <span className={styles.bookmarkWord}>{label}{"\u00a0"}</span><span>№{number}</span>
      </span>
    </Link>
  );
}

function Bookmarks({ locale, copy }: { locale: Locale; copy: TalesCopy }) {
  return (
    <nav className={styles.bookmarks} aria-label={copy.songsTitle}>
      {[songs.slice(0, 4), songs.slice(4)].map((group, index) => (
        <div className={styles.bookmarkGroup} key={index}>
          {group.map(song => <Bookmark key={song.slug} song={song} locale={locale} label={copy.song} />)}
        </div>
      ))}
    </nav>
  );
}

function AlbumLink({ copy, locale }: { copy: TalesCopy; locale: Locale }) {
  // Artist profiles are not album URLs. Before release, retain the visual label
  // without publishing a misleading destination or an empty href.
  return release.albumHref ? (
    <a className={styles.listen} href={release.albumHref} target="_blank" rel="noopener noreferrer">{copy.listen}</a>
  ) : (
    <span className={styles.listen} aria-disabled="true" title={messages[locale].music.pending}>{copy.listen}</span>
  );
}

/** Keep authored Figma wraps without duplicating text or fixing its height. */
function IntroText({ text, locale }: { text: string; locale: Locale }) {
  const parts: ReactNode[] = [];
  let offset = 0;

  for (const { before, at } of talesIntroBreaks[locale] ?? []) {
    const index = text.indexOf(` ${before}`, offset);
    if (index < 0) continue;
    parts.push(text.slice(offset, index), " ",
      <br key={index} className={styles.introBreak} data-layout={at} />);
    offset = index + 1;
  }

  return <>{parts}{text.slice(offset)}</>;
}

function BuyLink({ label }: { label: string }) {
  return <a className={styles.buy} href={release.bookHref} target="_blank" rel="noopener noreferrer">
    {label} <ArrowUpRight />
  </a>;
}

function Steps({ copy }: { copy: TalesCopy }) {
  return (
    <div className={styles.steps}>
      {copy.steps.map((step, index) => (
        <section key={index} className={styles.step} aria-labelledby={`tales-step-${index + 1}`}>
          <div className={styles.stepHeading}>
            <h2 id={`tales-step-${index + 1}`}>{index + 1}. {step.title}</h2>
            {index === 0 && <BuyLink label={copy.buy} />}
          </div>
          <div className={styles.stepBody}>
            <p>{step.text}{step.continuation && <> <span className={styles.continuation}>{step.continuation}</span></>}</p>
            {step.bullets && <ul>{step.bullets.map(item => <li key={item}>{item}</li>)}</ul>}
            {step.after && <p>{step.after}</p>}
          </div>
        </section>
      ))}
    </div>
  );
}

function BookSpread() {
  return (
    <div className={styles.bookSpread} aria-hidden="true">
      <Illustration name="book-left" width={432} height={618} />
      <Illustration name="book-right" width={432} height={618} />
    </div>
  );
}

export function TalesPage({ locale }: { locale: Locale }) {
  const copy = pages[locale].tales;
  return (
    <div className={styles.page}>
      <div className={styles.canvas} data-figma-design="96:2,96:169">
        <SiteHeader locale={locale} slug="nevrida1" figmaAssets />
        <main className={styles.main} id="main">
          <div className={styles.hero}>
            <Illustration name="hero-desktop" mobile="hero-mobile" width={1125} height={620}
              className={styles.heroImage} alt={copy.title} priority />
            <Bookmarks locale={locale} copy={copy} />
          </div>
          <article className={styles.article}>
            <section className={styles.intro} aria-labelledby="tales-title">
              {/* A Belarusian lyric excerpt also remains in Belarusian in the Russian Figma frame. */}
              <p className={styles.poem} lang="be">
                <span>Ой вецер вее</span><span>у сэрцы засее</span><span>спевы маёй</span><span>зямлі...</span>
              </p>
              <div className={styles.introGrid}>
                <h1 id="tales-title" className={styles.albumTitle}><span>{copy.albumLabel}</span>{copy.albumName}</h1>
                <div className={styles.introCopy}>
                  <p className={styles.introParagraphs}>
                    {copy.intro.map((paragraph, index) => (
                      <span key={index}>{index > 0 && " "}<IntroText text={paragraph} locale={locale} /></span>
                    ))}
                  </p>
                  <AlbumLink copy={copy} locale={locale} />
                </div>
              </div>
            </section>
            <div className={styles.gallery} aria-hidden="true">
              <Illustration name="art-1" width={217} height={322} className={styles.artOne} />
              <Illustration name="art-2-desktop" mobile="art-2-mobile" width={175} height={236} className={styles.artTwo} />
              <Illustration name="art-3" width={404} height={406} className={styles.artThree} />
              <Illustration name="art-4" width={233} height={273} className={styles.artFour} />
            </div>
            <div className={styles.guide}>
              <Steps copy={copy} />
              <BookSpread />
              <Illustration name="finale-desktop" mobile="finale-mobile" width={939} height={343} className={styles.finale} />
            </div>
            <div className={styles.closing}>
              <Illustration name="moon" width={27} height={23} className={styles.moon} />
              <p>{copy.closing}</p>
              <div className={styles.publishers}>
                <Illustration name="shufliadka" width={90} height={76} alt="Шуфлядка пісьменніка" />
                <Illustration name="papuri" width={77} height={66} alt="Папуры" />
              </div>
            </div>
          </article>
        </main>
        <SiteFooter locale={locale} figmaAssets />
      </div>
    </div>
  );
}

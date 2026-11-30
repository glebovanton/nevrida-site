"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/data/i18n";
import styles from "./HomePage.module.scss";

// A single request for both labels. The Figma-derived decorative artwork remains
// visible if Denistina is not installed or the optional licensed webfont fails.
let fontReady: Promise<boolean> | undefined;
function hasDenistina() {
  return fontReady ??= document.fonts.load('400 24px "Nevrida Denistina"')
    .then(faces => faces.some(face => face.status === "loaded"))
    .catch(() => false);
}

export function HomeHandwriting({ locale, kind, words }: {
  locale: Locale;
  kind: "genre" | "slogan";
  words: readonly [string, string];
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    if (document.fonts) void hasDenistina().then(available => {
      if (mounted) setReady(available);
    });
    return () => { mounted = false; };
  }, []);
  const artLocale = locale === "be" ? "by" : locale;
  const fallback = locale === "en" ? undefined : `/figma/home-v2/${kind}-${artLocale}-fallback.svg`;
  const mobileFallback = kind === "genre" && fallback
    ? `/figma/home-v2/genre-${artLocale}-mobile-fallback.svg` : undefined;
  return (
    <span className={kind === "genre" ? styles.genre : styles.sloganHand}
      data-art-fallback={fallback ? "true" : undefined} data-font-ready={ready ? "true" : undefined}>
      {/* Live, localized text remains accessible, even if the decorative fallback is displayed. */}
      <span className={styles.handWords}>
        <span className={styles.handFirst}>{words[0]}</span>{" "}<span className={styles.handSecond}>{words[1]}</span>
      </span>
      {fallback && (
        <picture className={styles.handFallback} aria-hidden="true">
          {mobileFallback && <source media="(max-width: 899px)" srcSet={mobileFallback} />}
          <img src={fallback} alt="" draggable="false" />
        </picture>
      )}
    </span>
  );
}

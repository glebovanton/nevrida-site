import type { Locale } from "./i18n";

/** Homepage-only copy. Band biography remains in pages.ts, shared with About. */
export const homeCopy = {
  be: {
    title: ["Мяняемся,", "каб"], line: ["быць", "сабой"], genre: ["фольк-рок", "гурт"],
    read: "даведацца больш", project: "паглядзець", projectMobile: "Глядзець праект", listen: "Паслухаць нас",
    summary: { before: "Разам мы ", link: "стварылі праект", after: ", у якім захапляльныя паданні,\nмузычны альбом і чароўныя ілюстрацыі зліваюцца\nу дзіўны свет мар" },
    platforms: { youtube: "YouTube", yandex: "Яндэкс Музыка", apple: "Apple Music", spotify: "Spotify", vk: "VK Музыка", mts: "КІОН" },
  },
  ru: {
    title: ["Меняемся,", "чтобы"], line: ["быть", "собой"], genre: ["фолк-рок", "группа"],
    bioMobileBreakAfter: "существовавшей", read: "узнать подробнее", project: "посмотреть", projectMobile: "Смотреть проект", listen: "Послушать нас",
    summary: { before: "Вместе мы ", link: "создали проект", after: ", в котором захватывающие сказания,  музыкальный альбом и волшебные иллюстрации сливаются\nв удивительный мир грез" },
    platforms: { youtube: "YouTube", yandex: "Яндекс Музыка", apple: "Apple Music", spotify: "Spotify", vk: "VK Музыка", mts: "КИОН" },
  },
  en: {
    title: ["We change", "to"], line: ["be", "ourselves"], genre: ["folk-rock", "band"],
    read: "learn more", project: "view", projectMobile: "View the project", listen: "Listen to us",
    summary: { before: "Together we ", link: "created a project", after: " in which captivating tales, a music album and magical illustrations blend into a wondrous world of dreams" },
    platforms: { youtube: "YouTube", yandex: "Yandex Music", apple: "Apple Music", spotify: "Spotify", vk: "VK Music", mts: "KION" },
  },
} as const satisfies Record<Locale, {
  title: readonly [string, string]; line: readonly [string, string]; genre: readonly [string, string];
  bioMobileBreakAfter?: string;
  read: string; project: string; projectMobile: string; listen: string;
  summary: { before: string; link: string; after: string };
  platforms: Record<"youtube" | "yandex" | "apple" | "spotify" | "vk" | "mts", string>;
}>;

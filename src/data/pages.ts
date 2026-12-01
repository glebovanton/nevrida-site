import type { Locale } from "./i18n";
import { streaming } from "./streaming";

/** Published content pages. Keep this list separate from song data.
 * Add new editorial pages here only after their content and rendering are ready.
 * The /rider/ placeholder intentionally stays outside the indexable list.
 */
export const editorialSlugs = ["nevrida1", "nevrida2"] as const;
export type EditorialSlug = (typeof editorialSlugs)[number];

export function isEditorialSlug(value: string): value is EditorialSlug {
  return (editorialSlugs as readonly string[]).includes(value);
}

/** Owner-provided copy (BE/RU); English is an editorial translation. */
export const pages = {
  be: {
    band: {
      title: "Пра гурт Nevrida",
      paragraphs: [
        "Nevrida (Неўрыда) — беларускі калектыў, які сваёй творчасцю пагружае слухачоў у атмасферу шалёнага драйву і аўтэнтычнасці. Назва адсылае да міфічнай краіны неўраў, што існавала на тэрыторыі сучаснай Беларусі ў часы Герадота.",
        "Музыка гурта — унікальная сумесь альтэрнатыўнага року, этнічных духавых інструментаў з розных куткоў свету, сучаснай электронікі, а таксама спалучэння чыстага і народнага вакалу…",
      ],
      streams: "Слухайце Nevrida",
      storiesLink: "Казкі Неўрыды",
    },
    tales: {
      title: "Казкі Неўрыды",
      albumLabel: "Альбом",
      albumName: "“Казкі Неўрыды”",
      listen: "слухаць альбом",
      buy: "купіць",
      song: "Песня",
      intro: [
        "Зборнік «Казкі Неўрыды»\u00a0— гэта\u00a0сінтэз розных відаў мастацтва: музычнага\u00a0— ад\u00a0беларускага фольк-рок гурта «Nevrida», літаратурнага\u00a0— ад\u00a0пісьменнікаў суполкі «Шуфлядка пісьменніка» і\u00a0выдавецтва «Папуры», а\u00a0таксама выяўленчага\u00a0— ад\u00a0беларускай мастачкі Ганны Дзюковай Batori.",
        "Разам мы стварылі дзіўны свет, у\u00a0якім захапляючыя паданні, чароўная музыка і\u00a0нерэальныя ілюстрацыі зліваюцца ў\u00a0адзінае цэлае і\u00a0нясуць у\u00a0падарожжа па\u00a0таемных казачных сцежках краіны неўраў!",
      ],
      steps: [
        { title: "КУПІЦЕ КНІГУ", text: "Усё пачынаецца з адной кнігі. Гэта не проста зборнік гісторый, а сапраўдны ключ да чароўнага свету, якога часам так не хапае ў дарослым жыцці.", continuation: "Асаблівы падарунак для сябе ці блізкіх, які сагрэе душу і застанецца з вамі надоўга." },
        { title: "ЧЫТАЙЦЕ РАЗАМ З ДЗЕЦЬМІ", text: "Знайдзіце ўтульны момант, абдыміцеся і пачніце чытаць. Гісторыі ў кнізе напісаны такім чынам, каб іх было цікава слухаць не толькі дарослым, але і дзецям." },
        { title: "АЖЫВІЦЕ КАЗКУ МУЗЫКАЙ", text: "Самае цікавае!", continuation: "Пасля кожнай казкі вы знойдзеце QR-код:", bullets: ["Бярыце смартфон", "Навядзіце камеру на код", "Слухайце і атрымлівайце асалоду!"], after: "Код вядзе на старонку з песняй, напісанай менавіта для гэтай гісторыі. Казка не заканчваецца на апошнім радку — яна пачынае гучаць!" },
      ],
      closing: "Мы стварылі гэты праект, каб чытанне ператварылася ў сапраўдную сямейную прыгоду.",
      songsTitle: "Песні да казак",
    },
  },
  ru: {
    band: {
      title: "О группе Nevrida",
      paragraphs: [
        "Nevrida (Неврида) — белорусская группа, творчество которой погружает слушателей в атмосферу безумного драйва и аутентичности. Название отсылает к мифической стране невров, существовавшей на территории современной Беларуси во времена Геродота.",
        "Музыка группы – уникальный синтез альтернативного рока, этнических духовых из разных уголков мира, современной электроники и комбинации чистого и народного вокалов…",
      ],
      streams: "Слушайте Nevrida",
      storiesLink: "Сказки Невриды",
    },
    tales: {
      title: "Сказки Невриды",
      albumLabel: "Альбом",
      albumName: "“Казкі Неўрыды”",
      listen: "слушать альбом",
      buy: "купить",
      song: "Песня",
      intro: [
        "Сборник «Сказки Невриды» — это\u00a0синтез различных видов искусства: музыкального\u00a0— от\u00a0белорусской фолк-рок группы «Nevrida», литературного\u00a0— от\u00a0писателей сообщества «Шуфлядка писателя» и\u00a0издательства «Попурри», а\u00a0также изобразительного\u00a0— от\u00a0белорусской художницы Анны Дюковой Batori.",
        "Вместе мы\u00a0создали чудесный мир, в\u00a0котором захватывающие истории, волшебная музыка и\u00a0нереальные иллюстрации сливаются в\u00a0единое целое и\u00a0отправляют вас\u00a0в\u00a0путешествие по\u00a0таинственным сказочным тропинкам страны Невриды!",
      ],
      steps: [
        { title: "КУПИТЕ КНИГУ", text: "Всё начинается с одной книги. Это не просто сборник историй, а настоящий ключ к волшебному миру, которого порой так не хватает во взрослой жизни.", continuation: "Особенный подарок для себя или близких, который согреет душу и останется с вами надолго." },
        { title: "ЧИТАЙТЕ ВМЕСТЕ С ДЕТЬМИ", text: "Найдите уютный момент, обнимитесь и начните читать. Истории в книге написаны так, чтобы их было интересно слушать не только взрослым, но и детям." },
        { title: "ОЖИВИТЕ СКАЗКУ МУЗЫКОЙ", text: "Самое интересное!", continuation: "После каждой сказки вы найдёте QR-код:", bullets: ["Возьмите смартфон", "Наведите камеру на код", "Слушайте и наслаждайтесь!"], after: "Код ведёт на страницу с песней, написанной специально для этой истории. Сказка не заканчивается на последней строчке — она начинает звучать!" },
      ],
      closing: "Мы создали этот проект, чтобы чтение превратилось в настоящее семейное приключение.",
      songsTitle: "Песни к сказкам",
    },
  },
  en: {
    band: {
      title: "About Nevrida",
      paragraphs: [
        "Nevrida is a Belarusian band whose work immerses listeners in an atmosphere of wild energy and authenticity. The name refers to the mythical land of the Neuri, which existed on the territory of present-day Belarus in the time of Herodotus.",
        "The band's music is a unique blend of alternative rock, ethnic wind instruments from around the world, modern electronics, and a combination of clean and folk vocals…",
      ],
      streams: "Listen to Nevrida",
      storiesLink: "Tales of Nevrida",
    },
    tales: {
      title: "Tales of Nevrida",
      albumLabel: "Album",
      albumName: "“Tales of Nevrida”",
      listen: "listen to the album",
      buy: "buy",
      song: "Song",
      intro: [
        "Tales of Nevrida brings together several art forms: music by the Belarusian folk-rock band Nevrida; literature by writers from the Shufliadka Pismennika community and Papuri Publishing; and visual art by Belarusian artist Hanna Dziukava (Batori).",
        "Together, we have created a wondrous world where captivating legends, enchanting music, and extraordinary illustrations become one, inviting you along the secret fairy-tale paths of the land of the Neuri!",
      ],
      steps: [
        { title: "GET THE BOOK", text: "It all begins with a single book. It is not just a collection of stories, but a true key to a magical world that is sometimes missing in adult life.", continuation: "A special gift for yourself or your loved ones, one that will warm your heart and stay with you for a long time." },
        { title: "READ TOGETHER WITH YOUR CHILDREN", text: "Find a cosy moment, snuggle up, and start reading. These stories are written to captivate both children and adults." },
        { title: "BRING THE TALE TO LIFE WITH MUSIC", text: "Here comes the most exciting part!", continuation: "After each tale, you'll find a QR code:", bullets: ["Take your smartphone", "Point the camera at the code", "Listen and enjoy!"], after: "The code takes you to a song created especially for that story. The tale doesn't end with the last line — it comes alive in music!" },
      ],
      closing: "We created this project to turn reading into a true family adventure.",
      songsTitle: "Songs from the tales",
    },
  },
} satisfies Record<Locale, {
  band: { title: string; paragraphs: string[]; streams: string; storiesLink: string };
  tales: { title: string; albumLabel: string; albumName: string; listen: string; buy: string; song: string; intro: string[]; steps: { title: string; text: string; continuation?: string; bullets?: string[]; after?: string }[]; closing: string; songsTitle: string };
}>;

/** Author-inserted line breaks from the two Russian Figma text layers.
 * The actual copy stays in `intro` (also used by SEO); other locales wrap naturally.
 */
export type TalesIntroBreak = {
  before: string;
  at: "desktop" | "mobile" | "both";
};

export const talesIntroBreaks: Partial<Record<Locale, readonly TalesIntroBreak[]>> = {
  ru: [
    { before: "видов искусства:", at: "desktop" },
    { before: "группы «Nevrida»", at: "both" },
    { before: "Анны Дюковой", at: "both" },
    { before: "чудесный мир,", at: "mobile" },
    { before: "целое и", at: "mobile" },
  ],
};

/** Legacy editorial view of the shared artist URLs (no duplicated destinations). */
const artistLabels = {
  youtube: "YouTube Music", spotify: "Spotify", yandex: "Yandex Music",
  vk: "VK Music", apple: "Apple Music", mts: "MTS Music",
} as const;
const artistOrder = ["youtube", "spotify", "yandex", "vk", "apple", "mts"] as const;
export const artistPlatforms = artistOrder.flatMap(id => {
  const platform = streaming.find(item => item.id === id);
  return platform ? [{ label: artistLabels[id], href: platform.href }] : [];
});

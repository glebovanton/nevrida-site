import type { Song } from "./songs";

/** Artist-level streaming destinations supplied by the band (not per-song release links). */
export const streaming = [
  { id: "youtube", label: "YouTube", href: "https://www.youtube.com/@nevridaland/releases", icon: "youtube" },
  { id: "yandex", label: "Яндекс Музыка", href: "https://music.yandex.by/artist/11122604", icon: "yandexMusic" },
  { id: "apple", label: "Apple Music", href: "https://music.apple.com/ru/artist/nevrida/1557137102", icon: "appleMusic" },
  { id: "spotify", label: "Spotify", href: "https://open.spotify.com/artist/5dzQUl1rpFFyUtEKEWP8zu", icon: "spotify" },
  { id: "vk", label: "VK Музыка", href: "https://vk.ru/artist/2136024597768909749", icon: "vkMusic" },
  { id: "mts", label: "МТС Музыка", href: "https://music.mts.ru/artist/11122604", icon: "mtsMusic" },
] as const;


/** Release-day URL registry. Artist profiles above are separate from release URLs.
 * Keep track URLs here, separate from artist profiles.
 * Apple Music and iTunes have the same supplied URL: publish it under itunes only.
 * mtsMusic is the existing internal ID for KION Music. Omit unavailable services.
 * Keep existing QR slugs unchanged.
 */
type SongRelease = Pick<Song, "releaseLinks" | "additionalLinks">;

export const release = {
  albumHref: "https://band.link/n9NVE",
  bookHref: "https://oz.by/books/more101507109.html?srsltid=AY6E962vtUGyEDLimYUxMDBjuNruSuiKUqCFF8XaFIfJtTso2Dp3z3kc", // Replace with the book product URL when available.
  songs: {
    intro: {
      releaseLinks: {
        yandexMusic: "https://music.yandex.ru/album/45050681/track/158511308?utm_source=web&utm_medium=copy_link",
        mtsMusic: "https://mts-music-spo.onelink.me/sKFX/c9okvepj",
        spotify: "https://open.spotify.com/track/5IZMhf1NkIa1mtKYBUzInn",
        vkMusic: "https://vk.ru/audio-2001075296_157075296",
        itunes: "https://music.apple.com/by/album/%D1%81%D0%BF%D0%B5%D0%B2%D1%8B-%D0%BC%D0%B0%D1%91%D0%B9-%D0%B7%D1%8F%D0%BC%D0%BB%D1%96/6836033699?i=6836034103&l=ru",
        youtube: "https://www.youtube.com/watch?v=Zl-4i44yJZ4&list=OLAK5uy_nLyP_xkQf7wfYR03CROp7JWbPOIpBxrHw&index=2",
      },
    },
    "zabiary-miane": {
      releaseLinks: {
        yandexMusic: "https://music.yandex.ru/album/45050681/track/158511311?utm_source=web&utm_medium=copy_link",
        mtsMusic: "https://mts-music-spo.onelink.me/sKFX/sa7kcqni",
        spotify: "https://open.spotify.com/track/0zbYEVQLIyGkFVC3JM0HsD",
        vkMusic: "https://vk.ru/audio-2001075293_157075293",
        itunes: "https://music.apple.com/by/album/%D0%B7%D0%B0%D0%B1%D1%8F%D1%80%D1%8B-%D0%BC%D1%8F%D0%BD%D0%B5-remastered/6836033699?i=6836034301&l=ru",
        youtube: "https://www.youtube.com/watch?v=O_AkYzbxhnc&list=OLAK5uy_nLyP_xkQf7wfYR03CROp7JWbPOIpBxrHw&index=4",
      },
    },
    "taverna-dlya-syabrou": {
      releaseLinks: {
        yandexMusic: "https://music.yandex.ru/album/45050681/track/158511312?utm_source=web&utm_medium=copy_link",
        mtsMusic: "https://mts-music-spo.onelink.me/sKFX/5a5dr9t6",
        spotify: "https://open.spotify.com/track/3Ejz8KubmD1ZVB7lvfRBAX",
        vkMusic: "https://vk.ru/audio-2001075292_157075292",
        itunes: "https://music.apple.com/by/album/%D1%82%D0%B0%D0%B2%D0%B5%D1%80%D0%BD%D0%B0-%D0%B4%D0%BB%D1%8F-%D1%81%D1%8F%D0%B1%D1%80%D0%BE%D1%9E/6836033699?i=6836034643&l=ru",
        youtube: "https://www.youtube.com/watch?v=Ybz6KIIvLOc&list=OLAK5uy_nLyP_xkQf7wfYR03CROp7JWbPOIpBxrHw&index=5",
      },
    },
    kalyhanka: {
      releaseLinks: {
        yandexMusic: "https://music.yandex.ru/album/45050681/track/158511310?utm_source=web&utm_medium=copy_link",
        mtsMusic: "https://mts-music-spo.onelink.me/sKFX/tzi2a5oo",
        spotify: "https://open.spotify.com/track/3MsO69qu8SxKSsksRN1bWN",
        vkMusic: "https://vk.ru/audio-2001075294_157075294",
        itunes: "https://music.apple.com/by/album/%D0%BA%D0%B0%D0%BB%D1%8B%D1%85%D0%B0%D0%BD%D0%BA%D0%B0-remastered/6836033699?i=6836034296&l=ru",
        youtube: "https://www.youtube.com/watch?v=ZuXeZEoSc7c&list=OLAK5uy_nLyP_xkQf7wfYR03CROp7JWbPOIpBxrHw&index=3",
      },
    },
    "tsyabe-mala": {
      releaseLinks: {
        yandexMusic: "https://music.yandex.ru/album/45050681/track/158511313?utm_source=web&utm_medium=copy_link",
        mtsMusic: "https://mts-music-spo.onelink.me/sKFX/l1pq99gh",
        spotify: "https://open.spotify.com/track/2iLjAZfWm7O5shEbTgINlC",
        vkMusic: "https://vk.ru/audio-2001075291_157075291",
        itunes: "https://music.apple.com/by/album/%D1%86%D1%8F%D0%B1%D0%B5-%D0%BC%D0%B0%D0%BB%D0%B0/6836033699?i=6836034655&l=ru",
        youtube: "https://www.youtube.com/watch?v=68CHzDX92t0&list=OLAK5uy_nLyP_xkQf7wfYR03CROp7JWbPOIpBxrHw&index=6",
      },
    },
    "vouchaya-krou": {
      releaseLinks: {
        yandexMusic: "https://music.yandex.ru/album/45050681/track/158511309?utm_source=web&utm_medium=copy_link",
        mtsMusic: "https://mts-music-spo.onelink.me/sKFX/bk7e9qzl",
        spotify: "https://open.spotify.com/track/09G5KgR49QnYP17KLW5HzA",
        vkMusic: "https://vk.ru/audio-2001075295_157075295",
        itunes: "https://music.apple.com/by/album/%D0%B2%D0%BE%D1%9E%D1%87%D0%B0%D1%8F-%D0%BA%D1%80%D0%BE%D1%9E/6836033699?i=6836034124&l=ru",
        youtube: "https://www.youtube.com/watch?v=iG5wSSk-ydw&list=OLAK5uy_nLyP_xkQf7wfYR03CROp7JWbPOIpBxrHw&index=2",
      },
    },
    zhahi: {
      releaseLinks: {
        yandexMusic: "https://music.yandex.ru/album/45050681/track/158511314?utm_source=web&utm_medium=copy_link",
        mtsMusic: "https://mts-music-spo.onelink.me/sKFX/d6top7t9",
        spotify: "https://open.spotify.com/track/0B72omxv6A7T9p7yYjsLk3",
        vkMusic: "https://vk.ru/audio-2001075290_157075290",
        itunes: "https://music.apple.com/by/album/%D0%B6%D0%B0%D1%85%D1%96/6836033699?i=6836034804&l=ru",
        youtube: "https://www.youtube.com/watch?v=nOVTQ_eaN7o&list=OLAK5uy_nLyP_xkQf7wfYR03CROp7JWbPOIpBxrHw&index=7",
      },
    },
    "ty-geta-ya": {
      releaseLinks: {
        yandexMusic: "https://music.yandex.ru/album/45050681/track/158511315?utm_source=web&utm_medium=copy_link",
        mtsMusic: "https://mts-music-spo.onelink.me/sKFX/my4vdod2",
        spotify: "https://open.spotify.com/track/6vL0mNgLVgcsmrD0D6gWJR",
        vkMusic: "https://vk.ru/audio-2001075289_157075289",
        itunes: "https://music.apple.com/by/album/%D1%82%D1%8B-%D0%B3%D1%8D%D1%82%D0%B0-%D1%8F/6836033699?i=6836034997&l=ru",
        youtube: "https://www.youtube.com/watch?v=ffU8zpkhrxQ&list=OLAK5uy_nLyP_xkQf7wfYR03CROp7JWbPOIpBxrHw&index=8",
      },
    },
  },
} satisfies { albumHref: string; bookHref: string; songs: Record<string, SongRelease> };

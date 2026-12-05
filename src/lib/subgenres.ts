/**
 * Subgenres for Discover. TMDB has no subgenre field, so each one is a TMDB
 * Discover query: its parent genre, plus extra genres (all must match) and/or
 * keyword ids (any may match). Movies and TV are mapped separately because
 * TMDB's TV genres differ (no Thriller, Horror or Romance; "Action & Adventure",
 * "Sci-Fi & Fantasy", "War & Politics" instead), so a subgenre can sit under a
 * different parent for TV, or be movie-only / TV-only.
 *
 * Keyword ids come from TMDB's /search/keyword. Every mapping was checked to
 * return sensible popular titles for each media type it lists; re-check with a
 * quick Discover query when adding one.
 *
 * Pure data with no imports, so scripts can load it too.
 */

/** TMDB movie genre ids. */
const M = {
  action: 28,
  adventure: 12,
  animation: 16,
  comedy: 35,
  crime: 80,
  documentary: 99,
  drama: 18,
  family: 10751,
  fantasy: 14,
  history: 36,
  horror: 27,
  music: 10402,
  mystery: 9648,
  romance: 10749,
  scifi: 878,
  thriller: 53,
  war: 10752,
  western: 37,
} as const;

/** TMDB TV genre ids. */
const T = {
  actionAdventure: 10759,
  animation: 16,
  comedy: 35,
  crime: 80,
  documentary: 99,
  drama: 18,
  family: 10751,
  kids: 10762,
  mystery: 9648,
  scifiFantasy: 10765,
  warPolitics: 10768,
  western: 37,
} as const;

/** TMDB keyword ids. */
const K = {
  spy: 470,
  espionage: 5265,
  spyThriller: 217282,
  psychologicalThriller: 12565,
  crimeThriller: 355372,
  politicalThriller: 209817,
  conspiracy: 10410,
  serialKiller: 10714,
  eroticThriller: 207767,
  heist: 10051,
  romanticComedy: 389245,
  darkComedy: 10123,
  parody: 9755,
  spoof: 11931,
  satire: 8201,
  mockumentary: 11800,
  sitcom: 193171,
  standUp: 9716,
  sketch: 156203,
  teenComedy: 155722,
  buddyComedy: 167541,
  workplaceComedy: 210605,
  superhero: 9715,
  martialArts: 779,
  kungFu: 780,
  disaster: 10617,
  survival: 10349,
  assassin: 782,
  hitman: 2708,
  actionComedy: 247799,
  military: 162365,
  slasher: 12339,
  supernatural: 6152,
  supernaturalHorror: 256183,
  zombie: 12377,
  zombieApocalypse: 186565,
  vampire: 3133,
  foundFootage: 163053,
  folkHorror: 209568,
  bodyHorror: 283085,
  hauntedHouse: 3358,
  ghost: 162846,
  possession: 9712,
  psychologicalHorror: 295907,
  monster: 1299,
  giantMonster: 11100,
  kaiju: 161791,
  cyberpunk: 12190,
  spaceOpera: 161176,
  timeTravel: 4379,
  dystopia: 4565,
  alienInvasion: 14909,
  ai: 310,
  postApocalyptic: 4458,
  swordAndSorcery: 234213,
  fairyTale: 3205,
  darkFantasy: 177895,
  urbanFantasy: 298549,
  whodunit: 12570,
  murderMystery: 207046,
  detective: 703,
  neoNoir: 207268,
  filmNoir: 9807,
  policeProcedural: 268067,
  gangster: 3149,
  mafia: 10391,
  drugCartel: 10175,
  trueCrime: 33722,
  biography: 5565,
  periodDrama: 15060,
  historicalDrama: 192772,
  legalDrama: 222517,
  courtroom: 33519,
  medicalDrama: 208788,
  sportsDrama: 294708,
  sports: 6075,
  sport: 333328,
  comingOfAge: 10683,
  teenDrama: 193400,
  politicalDrama: 298528,
  musical: 4344,
  concert: 6029,
  musician: 4048,
  nature: 18330,
  wildlife: 9902,
  anime: 210024,
  stopMotion: 10121,
  adultAnimation: 161919,
  christmas: 207317,
  holiday: 65,
  romance: 9840,
  romanticDrama: 304976,
  teenRomance: 368947,
  lgbtRomance: 353629,
  worldWarII: 1956,
  vietnamWar: 2957,
  spaghettiWestern: 156212,
  neoWestern: 168713,
  politics: 6078,
  thriller: 316362,
  cop: 8015,
  lgbt: 158718,
  gay: 363345,
  gayRomance: 240305,
  lesbian: 264386,
  queer: 250606,
  highSchool: 6270,
  highSchoolSweetheart: 161272,
  firstLove: 157303,
} as const;

export type SubgenreQuery = {
  /** The main genre this subgenre is listed under. */
  parent: number;
  /** Extra genres that must all match too. */
  genres?: number[];
  /** Keyword ids; a title needs at least one of them. */
  keywords?: number[];
  /** Genres to leave out. */
  without?: number[];
};

export type Subgenre = {
  /** Used in the URL (`?sub=spy-thriller`); never change one once shipped. */
  slug: string;
  label: string;
  movie?: SubgenreQuery;
  tv?: SubgenreQuery;
};

export const SUBGENRES: Subgenre[] = [
  // Action / Action & Adventure
  {
    slug: "superhero",
    label: "Superhero",
    movie: { parent: M.action, keywords: [K.superhero] },
    tv: { parent: T.actionAdventure, keywords: [K.superhero] },
  },
  {
    slug: "martial-arts",
    label: "Martial arts",
    movie: { parent: M.action, keywords: [K.martialArts, K.kungFu] },
    tv: { parent: T.actionAdventure, keywords: [K.martialArts, K.kungFu] },
  },
  {
    slug: "action-comedy",
    label: "Action comedy",
    movie: { parent: M.action, genres: [M.comedy] },
    tv: { parent: T.actionAdventure, genres: [T.comedy] },
  },
  {
    slug: "hitman",
    label: "Hitman & assassin",
    movie: { parent: M.action, keywords: [K.assassin, K.hitman] },
    tv: { parent: T.actionAdventure, keywords: [K.assassin, K.hitman] },
  },
  {
    slug: "disaster",
    label: "Disaster",
    movie: { parent: M.action, keywords: [K.disaster] },
  },
  {
    slug: "military-action",
    label: "Military",
    movie: { parent: M.action, keywords: [K.military] },
    tv: { parent: T.actionAdventure, keywords: [K.military] },
  },

  // Adventure
  {
    slug: "survival",
    label: "Survival",
    movie: { parent: M.adventure, keywords: [K.survival] },
    tv: { parent: T.actionAdventure, keywords: [K.survival] },
  },

  // Animation
  {
    slug: "anime",
    label: "Anime",
    movie: { parent: M.animation, keywords: [K.anime] },
    tv: { parent: T.animation, keywords: [K.anime] },
  },
  {
    slug: "adult-animation",
    label: "Adult animation",
    movie: { parent: M.animation, keywords: [K.adultAnimation] },
    tv: { parent: T.animation, keywords: [K.adultAnimation] },
  },
  {
    slug: "stop-motion",
    label: "Stop motion",
    movie: { parent: M.animation, keywords: [K.stopMotion] },
  },

  // Comedy
  {
    slug: "rom-com",
    label: "Rom-com",
    movie: { parent: M.comedy, genres: [M.romance], without: [M.drama] },
    tv: { parent: T.comedy, keywords: [K.romanticComedy, K.romance], without: [T.animation] },
  },
  {
    slug: "dark-comedy",
    label: "Dark comedy",
    movie: { parent: M.comedy, keywords: [K.darkComedy] },
    tv: { parent: T.comedy, keywords: [K.darkComedy] },
  },
  {
    slug: "parody",
    label: "Parody & spoof",
    movie: { parent: M.comedy, keywords: [K.parody, K.spoof] },
    tv: { parent: T.comedy, keywords: [K.parody, K.spoof] },
  },
  {
    slug: "satire",
    label: "Satire",
    movie: { parent: M.comedy, keywords: [K.satire] },
    tv: { parent: T.comedy, keywords: [K.satire] },
  },
  {
    slug: "mockumentary",
    label: "Mockumentary",
    movie: { parent: M.comedy, keywords: [K.mockumentary] },
    tv: { parent: T.comedy, keywords: [K.mockumentary] },
  },
  {
    slug: "sitcom",
    label: "Sitcom",
    tv: { parent: T.comedy, keywords: [K.sitcom] },
  },
  {
    slug: "teen-comedy",
    label: "Teen comedy",
    movie: { parent: M.comedy, keywords: [K.teenComedy] },
    tv: { parent: T.comedy, keywords: [K.teenComedy] },
  },
  {
    slug: "stand-up",
    label: "Stand-up",
    movie: { parent: M.comedy, keywords: [K.standUp] },
    tv: { parent: T.comedy, keywords: [K.standUp, K.sketch] },
  },

  // Crime
  {
    slug: "heist",
    label: "Heist",
    movie: { parent: M.crime, keywords: [K.heist] },
    tv: { parent: T.crime, keywords: [K.heist] },
  },
  {
    slug: "gangster",
    label: "Gangster & mafia",
    movie: { parent: M.crime, keywords: [K.gangster, K.mafia, K.drugCartel] },
    tv: { parent: T.crime, keywords: [K.gangster, K.mafia, K.drugCartel] },
  },
  {
    slug: "police-procedural",
    label: "Cops & police",
    movie: { parent: M.crime, keywords: [K.policeProcedural, K.cop] },
    tv: { parent: T.crime, keywords: [K.policeProcedural] },
  },
  {
    slug: "neo-noir",
    label: "Noir",
    movie: { parent: M.crime, keywords: [K.neoNoir, K.filmNoir] },
    tv: { parent: T.crime, keywords: [K.neoNoir, K.filmNoir] },
  },
  {
    slug: "true-crime",
    label: "True crime",
    movie: { parent: M.crime, keywords: [K.trueCrime] },
    tv: { parent: T.crime, keywords: [K.trueCrime] },
  },

  // Documentary
  {
    slug: "nature-doc",
    label: "Nature & wildlife",
    movie: { parent: M.documentary, keywords: [K.nature, K.wildlife] },
    tv: { parent: T.documentary, keywords: [K.nature, K.wildlife] },
  },
  {
    slug: "true-crime-doc",
    label: "True crime",
    movie: { parent: M.documentary, keywords: [K.trueCrime] },
    tv: { parent: T.documentary, keywords: [K.trueCrime] },
  },
  {
    slug: "music-doc",
    label: "Music",
    movie: { parent: M.documentary, genres: [M.music] },
  },
  {
    slug: "sports-doc",
    label: "Sports",
    movie: { parent: M.documentary, keywords: [K.sports, K.sport] },
    tv: { parent: T.documentary, keywords: [K.sports, K.sport] },
  },

  // Drama
  {
    slug: "period-drama",
    label: "Period drama",
    movie: { parent: M.drama, keywords: [K.periodDrama, K.historicalDrama] },
    tv: { parent: T.drama, keywords: [K.periodDrama, K.historicalDrama] },
  },
  {
    slug: "legal-drama",
    label: "Legal drama",
    movie: { parent: M.drama, keywords: [K.legalDrama, K.courtroom] },
    tv: { parent: T.drama, keywords: [K.legalDrama, K.courtroom] },
  },
  {
    slug: "medical-drama",
    label: "Medical drama",
    tv: { parent: T.drama, keywords: [K.medicalDrama] },
  },
  {
    slug: "sports-drama",
    label: "Sports drama",
    movie: { parent: M.drama, keywords: [K.sportsDrama, K.sports, K.sport], without: [M.documentary] },
    tv: { parent: T.drama, keywords: [K.sportsDrama, K.sports, K.sport] },
  },
  {
    slug: "coming-of-age",
    label: "Coming of age",
    movie: { parent: M.drama, keywords: [K.comingOfAge] },
    tv: { parent: T.drama, keywords: [K.comingOfAge, K.teenDrama] },
  },
  {
    slug: "biopic",
    label: "Biopic",
    movie: { parent: M.drama, keywords: [K.biography], without: [M.documentary] },
    tv: { parent: T.drama, keywords: [K.biography], without: [T.documentary] },
  },
  {
    slug: "political-drama",
    label: "Political drama",
    movie: { parent: M.drama, keywords: [K.politicalDrama, K.politics] },
    tv: { parent: T.warPolitics, genres: [T.drama], keywords: [K.politicalDrama, K.politics] },
  },

  // Family
  {
    slug: "christmas",
    label: "Christmas & holiday",
    movie: { parent: M.family, keywords: [K.christmas, K.holiday] },
  },

  // Fantasy / Sci-Fi & Fantasy
  {
    slug: "sword-and-sorcery",
    label: "Sword & sorcery",
    movie: { parent: M.fantasy, keywords: [K.swordAndSorcery] },
    tv: { parent: T.scifiFantasy, keywords: [K.swordAndSorcery] },
  },
  {
    slug: "fairy-tale",
    label: "Fairy tale",
    movie: { parent: M.fantasy, keywords: [K.fairyTale] },
    tv: { parent: T.scifiFantasy, keywords: [K.fairyTale] },
  },
  {
    slug: "dark-fantasy",
    label: "Dark fantasy",
    movie: { parent: M.fantasy, keywords: [K.darkFantasy] },
    tv: { parent: T.scifiFantasy, keywords: [K.darkFantasy] },
  },
  {
    slug: "urban-fantasy",
    label: "Urban fantasy",
    tv: { parent: T.scifiFantasy, keywords: [K.urbanFantasy] },
  },

  // Horror (TV has no Horror genre: those sit under Mystery or Sci-Fi & Fantasy)
  {
    slug: "slasher",
    label: "Slasher",
    movie: { parent: M.horror, keywords: [K.slasher] },
    tv: { parent: T.mystery, keywords: [K.slasher] },
  },
  {
    slug: "supernatural-horror",
    label: "Supernatural horror",
    movie: { parent: M.horror, keywords: [K.supernaturalHorror, K.ghost, K.possession, K.hauntedHouse] },
    tv: { parent: T.mystery, keywords: [K.supernaturalHorror, K.ghost, K.possession, K.hauntedHouse] },
  },
  {
    slug: "psychological-horror",
    label: "Psychological horror",
    movie: { parent: M.horror, keywords: [K.psychologicalHorror] },
    tv: { parent: T.mystery, keywords: [K.psychologicalHorror] },
  },
  {
    slug: "zombie",
    label: "Zombie",
    movie: { parent: M.horror, keywords: [K.zombie, K.zombieApocalypse] },
    tv: { parent: T.scifiFantasy, keywords: [K.zombie, K.zombieApocalypse] },
  },
  {
    slug: "vampire",
    label: "Vampire",
    movie: { parent: M.horror, keywords: [K.vampire] },
    tv: { parent: T.scifiFantasy, keywords: [K.vampire] },
  },
  {
    slug: "monster",
    label: "Monster & creature",
    movie: { parent: M.horror, keywords: [K.monster, K.giantMonster, K.kaiju] },
  },
  {
    slug: "found-footage",
    label: "Found footage",
    movie: { parent: M.horror, keywords: [K.foundFootage] },
  },
  {
    slug: "folk-horror",
    label: "Folk horror",
    movie: { parent: M.horror, keywords: [K.folkHorror] },
  },
  {
    slug: "body-horror",
    label: "Body horror",
    movie: { parent: M.horror, keywords: [K.bodyHorror] },
  },

  // Music
  {
    slug: "musical",
    label: "Musical",
    movie: { parent: M.music, keywords: [K.musical] },
  },
  {
    slug: "music-biopic",
    label: "Music biopic",
    movie: { parent: M.music, keywords: [K.biography], without: [M.documentary] },
  },

  // Mystery
  {
    slug: "whodunit",
    label: "Whodunit",
    movie: { parent: M.mystery, keywords: [K.whodunit, K.murderMystery] },
    tv: { parent: T.mystery, keywords: [K.whodunit, K.murderMystery] },
  },
  {
    slug: "detective",
    label: "Detective",
    movie: { parent: M.mystery, keywords: [K.detective] },
    tv: { parent: T.mystery, keywords: [K.detective] },
  },

  // Romance (TV has no Romance genre: those sit under Drama)
  {
    slug: "romantic-drama",
    label: "Romantic drama",
    movie: { parent: M.romance, genres: [M.drama] },
    tv: { parent: T.drama, keywords: [K.romanticDrama, K.romance] },
  },
  {
    slug: "teen-romance",
    label: "Teen romance",
    movie: { parent: M.romance, keywords: [K.teenRomance, K.highSchool, K.highSchoolSweetheart, K.firstLove] },
    tv: { parent: T.drama, keywords: [K.teenRomance, K.highSchoolSweetheart, K.firstLove], without: [T.animation] },
  },
  {
    slug: "lgbtq-romance",
    label: "LGBTQ+ romance",
    movie: { parent: M.romance, keywords: [K.lgbtRomance, K.lgbt, K.gay, K.gayRomance, K.lesbian, K.queer] },
  },

  // Science Fiction / Sci-Fi & Fantasy
  {
    slug: "space-opera",
    label: "Space opera",
    movie: { parent: M.scifi, keywords: [K.spaceOpera] },
    tv: { parent: T.scifiFantasy, keywords: [K.spaceOpera] },
  },
  {
    slug: "cyberpunk",
    label: "Cyberpunk",
    movie: { parent: M.scifi, keywords: [K.cyberpunk] },
    tv: { parent: T.scifiFantasy, keywords: [K.cyberpunk] },
  },
  {
    slug: "time-travel",
    label: "Time travel",
    movie: { parent: M.scifi, keywords: [K.timeTravel] },
    tv: { parent: T.scifiFantasy, keywords: [K.timeTravel] },
  },
  {
    slug: "dystopia",
    label: "Dystopia & post-apocalypse",
    movie: { parent: M.scifi, keywords: [K.dystopia, K.postApocalyptic] },
    tv: { parent: T.scifiFantasy, keywords: [K.dystopia, K.postApocalyptic] },
  },
  {
    slug: "alien-invasion",
    label: "Alien invasion",
    movie: { parent: M.scifi, keywords: [K.alienInvasion] },
    tv: { parent: T.scifiFantasy, keywords: [K.alienInvasion] },
  },
  {
    slug: "ai-robots",
    label: "AI & robots",
    movie: { parent: M.scifi, keywords: [K.ai] },
    tv: { parent: T.scifiFantasy, keywords: [K.ai] },
  },

  // Thriller (TV has no Thriller genre: those sit under the closest TV genre)
  {
    slug: "spy-thriller",
    label: "Spy thriller",
    movie: { parent: M.thriller, keywords: [K.spy, K.espionage, K.spyThriller] },
    tv: { parent: T.actionAdventure, keywords: [K.spy, K.espionage, K.spyThriller] },
  },
  {
    slug: "psychological-thriller",
    label: "Psychological thriller",
    movie: { parent: M.thriller, keywords: [K.psychologicalThriller] },
    tv: { parent: T.mystery, keywords: [K.psychologicalThriller] },
  },
  {
    slug: "crime-thriller",
    label: "Crime thriller",
    movie: { parent: M.thriller, genres: [M.crime] },
    tv: { parent: T.crime, keywords: [K.crimeThriller, K.thriller] },
  },
  {
    slug: "serial-killer",
    label: "Serial killer",
    movie: { parent: M.thriller, keywords: [K.serialKiller] },
    tv: { parent: T.crime, keywords: [K.serialKiller] },
  },
  {
    slug: "political-thriller",
    label: "Political thriller",
    movie: { parent: M.thriller, keywords: [K.politicalThriller, K.conspiracy] },
    tv: { parent: T.warPolitics, keywords: [K.politicalThriller, K.conspiracy] },
  },
  {
    slug: "erotic-thriller",
    label: "Erotic thriller",
    movie: { parent: M.thriller, keywords: [K.eroticThriller] },
  },

  // War / War & Politics
  {
    slug: "world-war-ii",
    label: "World War II",
    movie: { parent: M.war, keywords: [K.worldWarII] },
    tv: { parent: T.warPolitics, keywords: [K.worldWarII] },
  },
  {
    slug: "vietnam-war",
    label: "Vietnam War",
    movie: { parent: M.war, keywords: [K.vietnamWar] },
  },

  // Western
  {
    slug: "spaghetti-western",
    label: "Spaghetti western",
    movie: { parent: M.western, keywords: [K.spaghettiWestern] },
  },
  {
    slug: "neo-western",
    label: "Neo-western",
    movie: { parent: M.western, keywords: [K.neoWestern] },
  },
];

/** The subgenres listed under a genre, for one media type. */
export function subgenresOf(type: "movie" | "tv", genre: number) {
  return SUBGENRES.filter((s) => s[type]?.parent === genre);
}

/** A subgenre by slug, if it exists for this media type. */
export function findSubgenre(type: "movie" | "tv", slug: string | undefined) {
  const s = slug ? SUBGENRES.find((x) => x.slug === slug) : undefined;
  return s?.[type] ? { ...s, query: s[type] } : undefined;
}

/** TMDB Discover params for a subgenre (with_genres: all must match; with_keywords: any). */
export function subgenreParams(q: SubgenreQuery) {
  return {
    with_genres: [q.parent, ...(q.genres ?? [])].join(","),
    with_keywords: q.keywords?.length ? q.keywords.join("|") : undefined,
    without_genres: q.without?.length ? q.without.join(",") : undefined,
  };
}

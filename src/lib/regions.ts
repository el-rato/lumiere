/** Countries offered for where-to-watch data (ISO 3166-1 codes TMDB has provider data for). */
export const REGIONS = [
  "AR", "AT", "AU", "BE", "BR", "CA", "CH", "CL", "CO", "CZ", "DE", "DK", "ES", "FI", "FR", "GB", "GR", "HK", "HU",
  "ID", "IE", "IL", "IN", "IT", "JP", "KR", "MX", "MY", "NL", "NO", "NZ", "PH", "PL", "PT", "RO", "SE", "SG", "TH",
  "TR", "TW", "UA", "US", "ZA",
] as const;

export type Region = (typeof REGIONS)[number];

const names = new Intl.DisplayNames(["en"], { type: "region" });

/** Regions with their English names, sorted by name. */
export const REGION_OPTIONS = REGIONS.map((code) => ({ value: code, label: names.of(code) ?? code })).toSorted((a, b) =>
  a.label.localeCompare(b.label),
);

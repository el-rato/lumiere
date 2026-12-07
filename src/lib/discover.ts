/** Filter choices for the app API's Discover (`/api/v1/discover`) and the Rankings filters. */

export const DECADES = [2020, 2010, 2000, 1990, 1980, 1970, 1960];
export const SORTS = [
  { value: "popular", label: "Most popular" },
  { value: "top", label: "Highest rated" },
  { value: "new", label: "Newest" },
] as const;

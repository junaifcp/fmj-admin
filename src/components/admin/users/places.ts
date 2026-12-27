// `place` filter values of Users and FitMySkill Data: "Country", "Country|State" or
// "Country|State|City". They come from the backend (services/admin/candidatePlaces.ts).
import { useQuery } from "@tanstack/react-query";
import { candidateMetricsApi } from "@/api/candidateMetrics";
import type { PlaceCount } from "@/types/candidateMetrics";

export const DEMOGRAPHICS_KEY = "candidate-demographics";

const NOT_KNOWN = "-";
export const NO_PLACE = "none";
export const UNREAD_PLACE = "unknown";

const LEVELS = ["Country", "State", "City"] as const;

/** The last part on its own, for a list that already shows the rest. */
export const placeName = (place: PlaceCount): string =>
  place.name ?? `${LEVELS[place.value.split("|").length - 1]} not known`;

/** "India|Kerala|Kochi" → "Kochi, Kerala, India". */
export function placeLabel(value: string): string {
  if (value === NO_PLACE) return "Not added";
  if (value === UNREAD_PLACE) return "Not recognised";
  return value
    .split("|")
    .map((part, i) =>
      part === NOT_KNOWN ? `${LEVELS[i].toLowerCase()} not known` : part,
    )
    .reverse()
    .join(", ");
}

/** Every country, state and city in one list. */
export const flattenPlaces = (places: PlaceCount[]): PlaceCount[] =>
  places.flatMap((p) => [p, ...flattenPlaces(p.children ?? [])]);

/** The places candidates live in, for the filters. */
export const usePlaceOptions = () =>
  useQuery({
    queryKey: [DEMOGRAPHICS_KEY, "options"],
    queryFn: () => candidateMetricsApi.getDemographics(),
    select: (d) => d.places,
    staleTime: 5 * 60 * 1000,
  });

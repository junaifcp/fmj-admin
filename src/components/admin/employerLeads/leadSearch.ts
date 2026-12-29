// Employer lead conversion 4.2 / 4.3: the two searches a lead uses, on the app's own
// suggestion calls. A picked place is sent as its `placeId`; the server resolves it.
import { getJobTitleSuggestions } from "@/api/suggestions";
import { getPlaceSuggestions } from "@/api/places";

export interface PickOption {
  id: string;
  label: string;
  sub?: string;
}

export const searchTitles = async (q: string, signal: AbortSignal): Promise<PickOption[]> =>
  (await getJobTitleSuggestions(q, 8, { signal })).map((t) => ({ id: t._id, label: t.name }));

export const searchPlaces = async (q: string, signal: AbortSignal): Promise<PickOption[]> =>
  (await getPlaceSuggestions(q, 8, { signal })).map((p) => ({
    id: p.placeId,
    label: p.structured?.main_text || p.description,
    sub: p.structured?.secondary_text || undefined,
  }));

/** "Thrissur, Kerala, India" from a picked place. */
export const placeText = (o: PickOption): string => [o.label, o.sub].filter(Boolean).join(", ");

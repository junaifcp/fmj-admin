// The brand kit (GET /admin/marketing/brand-kit, docs/email-marketing-ses 1.7, 2.7). When
// it can't load, the defaults stand in (`fromServer: false`), so a new email can still
// be made; the gallery says so.
import { useQuery } from "@tanstack/react-query";
import { marketingAdminApi } from "@/api/marketingAdmin";
import { DEFAULT_BRAND, type BrandKit } from "@/features/email-builder/starters/brand";

export const BRAND_KIT_QUERY_KEY = ["marketing-brand-kit"] as const;

export function useBrandKit(enabled = true): {
  brand: BrandKit;
  /** False while loading and when the kit couldn't load (the defaults are used). */
  fromServer: boolean;
  isLoading: boolean;
  isError: boolean;
} {
  const query = useQuery({
    queryKey: BRAND_KIT_QUERY_KEY,
    queryFn: () => marketingAdminApi.getBrandKit(),
    staleTime: 5 * 60_000,
    retry: 1,
    enabled,
  });
  return {
    brand: query.data ?? DEFAULT_BRAND,
    fromServer: !!query.data,
    isLoading: query.isLoading,
    isError: query.isError && !query.data,
  };
}

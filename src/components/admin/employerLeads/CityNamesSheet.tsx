// Employer lead conversion 4.3 (docs/employer-lead-conversion/phases/04.3): the city
// spellings of the lookup table (locked 21–22). An admin picks the place a spelling stands
// for once; every waiting lead with that spelling is then checked again. Tabs: Not found
// (default), Set by us, Found ("Found" lets an admin correct a wrong automatic match).
import React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Loader2, Search } from "lucide-react";
import { employerAdLeadsApi, employerAdLeadKeys } from "@/api/employerAdLeads";
import type { CityPlaceItem, CityPlaceStatus } from "@/types/employerAdLeads";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CITY_TABS, cityPlaceLine, recheckedToast, sortCityPlaces, waitingLabel } from "./employerLeadsFormat";
import { leadApiError } from "./leadActions";
import { placeText, searchPlaces } from "./leadSearch";
import SearchPick from "./SearchPick";

const PAGE_SIZE = 50;

const EMPTY: Readonly<Record<CityPlaceStatus, string>> = {
  unresolved: "Every city spelling has a place.",
  admin: "No spelling was set by an admin yet.",
  auto: "No spelling was matched by itself yet.",
};

/** One spelling: what it is, how many leads wait on it, and Pick a place → Save. */
const CityRow: React.FC<{ item: CityPlaceItem }> = ({ item }) => {
  const queryClient = useQueryClient();
  const [picked, setPicked] = React.useState<{ placeId: string; label: string } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const save = useMutation({
    mutationFn: (placeId: string) => employerAdLeadsApi.setCityPlace(item.key, placeId),
    onSuccess: (r) => {
      toast.success(recheckedToast(r.rechecked), { description: `"${item.text}" is now ${r.item.label ?? "set"}.` });
      setPicked(null);
      setError(null);
      // The sheet, its count, the leads table and the tab counts (step 5).
      void queryClient.invalidateQueries({ queryKey: employerAdLeadKeys.all });
    },
    onError: (e) => {
      const err = leadApiError(e);
      // A place outside India, or a state: the server's own words, under the picker (step 4).
      if (err.status === 400) setError(err.message);
      else toast.error("Could not save the city name", { description: err.message });
    },
  });
  return (
    <li className="space-y-1 rounded border p-3 text-sm" data-testid={`city-${item.key}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="break-words font-medium">{item.text}</div>
          <div className="text-xs text-muted-foreground">{cityPlaceLine(item)}</div>
        </div>
        <span className={`shrink-0 whitespace-nowrap text-xs ${item.waiting > 0 ? "font-medium text-amber-800" : "text-muted-foreground"}`}>
          {waitingLabel(item.waiting)}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
        {picked && (
          <>
            <span className="rounded-full border bg-muted px-2 py-0.5">Will use: {picked.label}</span>
            <Button size="sm" className="h-7" disabled={save.isPending} onClick={() => save.mutate(picked.placeId)}>
              {save.isPending && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}
              Save
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7"
              disabled={save.isPending}
              onClick={() => {
                setPicked(null);
                setError(null);
              }}
            >
              Cancel
            </Button>
          </>
        )}
        <SearchPick
          label={picked ? "Pick another place" : "Pick a place"}
          placeholder="Search a city or district"
          disabled={save.isPending}
          search={searchPlaces}
          onPick={(o) => {
            setPicked({ placeId: o.id, label: placeText(o) });
            setError(null);
          }}
        />
      </div>
      {error && (
        <p className="text-xs text-red-700" role="alert">
          {error}
        </p>
      )}
    </li>
  );
};

const CityNamesSheet: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const [status, setStatus] = React.useState<CityPlaceStatus>("unresolved");
  const [page, setPage] = React.useState(1);
  const [typed, setTyped] = React.useState("");
  const [q, setQ] = React.useState("");
  // The search reaches the request after a short pause.
  React.useEffect(() => {
    const t = setTimeout(() => {
      setQ(typed.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [typed]);

  const params = { status, q: q || undefined, page, limit: PAGE_SIZE };
  const list = useQuery({
    queryKey: employerAdLeadKeys.cityPlaces(params),
    queryFn: () => employerAdLeadsApi.listCityPlaces(params),
    enabled: open,
    placeholderData: (prev) => prev,
  });
  const totalPages = list.data?.meta.totalPages ?? 1;
  const rows = sortCityPlaces(list.data?.items ?? []);

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>City names</SheetTitle>
          <SheetDescription>
            How employers typed their city. Pick the place a spelling stands for once; every lead that waits with
            that spelling is checked again.
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-3 pt-4">
          <Tabs
            value={status}
            onValueChange={(v) => {
              setStatus(v as CityPlaceStatus);
              setPage(1);
            }}
          >
            <TabsList>
              {CITY_TABS.map((t) => (
                <TabsTrigger key={t.key} value={t.key}>
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Search a spelling or a place"
              className="pl-10"
              aria-label="Search city names"
            />
          </div>

          {list.isError ? (
            <Alert variant="destructive">
              <AlertDescription className="flex items-center justify-between gap-4">
                <span>{list.error instanceof Error ? list.error.message : "Could not load the city names"}</span>
                <Button variant="outline" size="sm" onClick={() => void list.refetch()}>
                  Try again
                </Button>
              </AlertDescription>
            </Alert>
          ) : list.isPending ? (
            Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">{q ? "Nothing matches this search." : EMPTY[status]}</p>
          ) : (
            <ul className={`space-y-2 ${list.isFetching ? "opacity-60" : ""}`}>
              {rows.map((item) => (
                <CityRow key={`${item.key}:${item.placeId ?? ""}:${item.status}`} item={item} />
              ))}
            </ul>
          )}

          {list.data && totalPages > 1 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Page {page} of {totalPages} · {list.data.meta.total} spellings
              </span>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page">
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default CityNamesSheet;

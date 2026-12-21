// src/components/admin/conversion/TitleMultiSelect.tsx
// Admin Matching & conversion 3.2: the job title filter (locked 11). A popover with a
// server search: the options are /title-options for the current view (every filter but
// titles; `q` is the title search), each with its count. Picked titles stay at the top
// even when the search hides them. At most 50.
import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown } from "lucide-react";
import { conversionAdminApi } from "@/api/conversionAdmin";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import type { TitleOption } from "@/types/conversion";
import { conversionKeys } from "./conversionKeys";
import { MAX_TITLES, toggleTitle } from "./conversionUrl";
import { countText, keyAsLabel } from "./conversionFormat";

const SEARCH_DEBOUNCE_MS = 250;

export function TitleMultiSelect({
  id,
  selected,
  onChange,
  baseQuery,
  labelOf,
  remember,
}: {
  id: string;
  selected: string[];
  onChange: (next: string[]) => void;
  /** The API query of the view, without titles and q. */
  baseQuery: Record<string, string>;
  labelOf: (key: string) => string | undefined;
  /** Keep the labels the options name, so chips can show them. */
  remember: (options: TitleOption[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setSearch(input.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [input]);
  // Each opening starts with an empty search.
  const openChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setInput("");
      setSearch("");
    }
  };

  const options = useQuery({
    queryKey: conversionKeys.titleOptions(baseQuery, search),
    queryFn: ({ signal }) => conversionAdminApi.titleOptions(baseQuery, search, { signal }),
    enabled: open,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
  useEffect(() => {
    if (options.data) remember(options.data);
  }, [options.data, remember]);

  const label = (key: string) => labelOf(key) ?? keyAsLabel(key);
  const full = selected.length >= MAX_TITLES;
  const rest = (options.data ?? []).filter((o) => !selected.includes(o.key));
  const trigger =
    selected.length === 0
      ? "Any title"
      : selected.length === 1
        ? label(selected[0])
        : `${selected.length} titles`;

  return (
    <Popover open={open} onOpenChange={openChange}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between font-normal"
        >
          <span className="truncate">{trigger}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[16rem] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput value={input} onValueChange={setInput} placeholder="Search titles" />
          <CommandList>
            {selected.length > 0 && (
              <CommandGroup heading={`Picked (${selected.length} of ${MAX_TITLES})`}>
                {selected.map((key) => (
                  <CommandItem
                    key={`picked-${key}`}
                    value={`picked:${key}`}
                    onSelect={() => onChange(toggleTitle(selected, key, false))}
                  >
                    <Check className="mr-2 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{label(key)}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            <CommandGroup heading={search ? "Matching titles" : "Most common"}>
              {options.isPending ? (
                <div className="space-y-2 p-2" aria-label="Loading titles">
                  <Skeleton className="h-5 w-full" />
                  <Skeleton className="h-5 w-4/5" />
                  <Skeleton className="h-5 w-3/5" />
                </div>
              ) : options.isError ? (
                <div className="flex items-center justify-between gap-2 px-2 py-3 text-sm text-destructive">
                  Couldn't load titles.
                  <Button size="sm" variant="outline" onClick={() => void options.refetch()}>
                    Retry
                  </Button>
                </div>
              ) : rest.length ? (
                rest.map((o) => (
                  <CommandItem
                    key={o.key}
                    value={`option:${o.key}`}
                    disabled={full}
                    onSelect={() => onChange(toggleTitle(selected, o.key, true))}
                  >
                    <span className="mr-2 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="flex-1 truncate">{o.label}</span>
                    <span className="ml-2 text-xs tabular-nums text-muted-foreground">{countText(o.count)}</span>
                  </CommandItem>
                ))
              ) : (
                <p className="px-2 py-4 text-center text-sm text-muted-foreground">No titles found.</p>
              )}
            </CommandGroup>
          </CommandList>
          {full && (
            <p className="border-t p-2 text-xs text-muted-foreground">
              {MAX_TITLES} titles picked: remove one to add another.
            </p>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}

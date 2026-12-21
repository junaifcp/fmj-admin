// src/components/admin/conversion/RecruiterSelect.tsx
// Admin Matching & conversion 3.2: one recruiter (locked 12), searched on the server with
// the Recruiters page's list call (recruiterAdminApi.list, `search`).
import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown } from "lucide-react";
import { recruiterAdminApi } from "@/api/recruiterAdmin";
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
import { personName } from "@/components/admin/recruiters/recruiterFormat";
import { cn } from "@/lib/utils";
import { conversionKeys } from "./conversionKeys";

const SEARCH_DEBOUNCE_MS = 250;
const PAGE = 20;

export function RecruiterSelect({
  id,
  value,
  onChange,
  nameOf,
  remember,
}: {
  id: string;
  value: string | null;
  onChange: (recruiterId: string | null) => void;
  nameOf: (id: string) => string | undefined;
  remember: (rows: { id: string; name: string }[]) => void;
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

  const list = useQuery({
    queryKey: conversionKeys.recruiters(search),
    queryFn: ({ signal }) => recruiterAdminApi.list(1, PAGE, search ? { search } : {}, { signal }),
    enabled: open,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
  const rows = (list.data?.data ?? []).map((r) => ({ id: r._id, name: personName(r) }));
  useEffect(() => {
    if (list.data) remember(list.data.data.map((r) => ({ id: r._id, name: personName(r) })));
  }, [list.data, remember]);

  const pick = (next: string | null) => {
    onChange(next);
    openChange(false);
  };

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
          <span className="truncate">{value ? nameOf(value) ?? "One recruiter" : "Any recruiter"}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[16rem] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput value={input} onValueChange={setInput} placeholder="Search recruiters" />
          <CommandList>
            <CommandGroup>
              <CommandItem value="any" onSelect={() => pick(null)}>
                <Check className={cn("mr-2 h-4 w-4", value ? "opacity-0" : "opacity-100")} aria-hidden="true" />
                Any recruiter
              </CommandItem>
              {list.isPending ? (
                <div className="space-y-2 p-2" aria-label="Loading recruiters">
                  <Skeleton className="h-5 w-full" />
                  <Skeleton className="h-5 w-3/4" />
                </div>
              ) : list.isError ? (
                <div className="flex items-center justify-between gap-2 px-2 py-3 text-sm text-destructive">
                  Couldn't load recruiters.
                  <Button size="sm" variant="outline" onClick={() => void list.refetch()}>
                    Retry
                  </Button>
                </div>
              ) : rows.length ? (
                rows.map((r) => (
                  <CommandItem key={r.id} value={`recruiter:${r.id}`} onSelect={() => pick(r.id)}>
                    <Check
                      className={cn("mr-2 h-4 w-4 shrink-0", value === r.id ? "opacity-100" : "opacity-0")}
                      aria-hidden="true"
                    />
                    <span className="truncate">{r.name}</span>
                  </CommandItem>
                ))
              ) : (
                <p className="px-2 py-4 text-center text-sm text-muted-foreground">No recruiters found.</p>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

import React, { useId, useMemo, useState } from "react";
import { ChevronRight, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { PlaceCount } from "@/types/candidateMetrics";
import {
  NO_PLACE,
  UNREAD_PLACE,
  flattenPlaces,
  placeLabel,
  placeName,
  usePlaceOptions,
} from "./places";

interface PlaceFilterProps {
  value: string[];
  onChange: (value: string[]) => void;
  /** Off where the page lists only some candidates: the numbers count all of them. */
  showCounts?: boolean;
}

const MAX_MATCHES = 50;

/** Pick countries, states and cities; several mean any of them. */
export const PlaceFilter: React.FC<PlaceFilterProps> = ({
  value,
  onChange,
  showCounts = true,
}) => {
  const id = useId();
  const { data, isLoading, isError, refetch } = usePlaceOptions();
  const [text, setText] = useState("");
  const [open, setOpen] = useState<string[]>([]);

  const all = useMemo(() => flattenPlaces(data?.countries ?? []), [data]);
  const query = text.trim().toLowerCase();
  const matches = query
    ? all.filter((p) => p.name?.toLowerCase().includes(query))
    : [];

  const toggle = (list: string[], item: string) =>
    list.includes(item) ? list.filter((v) => v !== item) : [...list, item];

  const option = (place: PlaceCount, label: string, depth = 0) => {
    const isOpen = open.includes(place.value);
    const inputId = `${id}-${place.value}`;
    return (
      <li key={place.value}>
        <div
          className="flex items-center gap-2 py-1"
          style={{ paddingLeft: `${depth * 1.25}rem` }}
        >
          <Checkbox
            id={inputId}
            checked={value.includes(place.value)}
            onCheckedChange={() => onChange(toggle(value, place.value))}
          />
          <label
            htmlFor={inputId}
            className="min-w-0 flex-1 cursor-pointer break-words text-sm"
          >
            {label}
            {showCounts && (
              <span className="ml-1 text-xs text-muted-foreground">
                ({place.total.toLocaleString("en-IN")})
              </span>
            )}
          </label>
          {!query && place.children && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-6 w-6 shrink-0"
              aria-expanded={isOpen}
              aria-label={`Places in ${label}`}
              onClick={() => setOpen(toggle(open, place.value))}
            >
              <ChevronRight
                className={`h-4 w-4 transition-transform ${
                  isOpen ? "rotate-90" : ""
                }`}
              />
            </Button>
          )}
        </div>
        {!query && isOpen && place.children && (
          <ul>
            {place.children.map((c) => option(c, placeName(c), depth + 1))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {value.map((v) => (
            <Badge key={v} variant="secondary" className="gap-1">
              {placeLabel(v)}
              <button
                type="button"
                aria-label={`Remove ${placeLabel(v)}`}
                onClick={() => onChange(value.filter((x) => x !== v))}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
      {isLoading && <Skeleton className="h-24 w-full" />}
      {isError && !data && (
        <p className="text-sm text-destructive">
          Could not load places.{" "}
          <button type="button" className="underline" onClick={() => refetch()}>
            Retry
          </button>
        </p>
      )}
      {data && (
        <>
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search country, state or city"
            aria-label="Search country, state or city"
            className="h-9"
          />
          <ul className="max-h-56 overflow-y-auto pr-1">
            {query ? (
              <>
                {matches
                  .slice(0, MAX_MATCHES)
                  .map((p) => option(p, placeLabel(p.value)))}
                {matches.length === 0 && (
                  <li className="py-1 text-sm text-muted-foreground">
                    No candidates in a place with this name.
                  </li>
                )}
                {matches.length > MAX_MATCHES && (
                  <li className="py-1 text-xs text-muted-foreground">
                    Type more to narrow the list.
                  </li>
                )}
              </>
            ) : (
              <>
                {data.countries.map((c) => option(c, placeName(c)))}
                {option(
                  { ...data.none, value: NO_PLACE, name: null },
                  placeLabel(NO_PLACE),
                )}
                {option(
                  { ...data.unknown, value: UNREAD_PLACE, name: null },
                  placeLabel(UNREAD_PLACE),
                )}
              </>
            )}
          </ul>
        </>
      )}
      <p className="text-xs text-muted-foreground">
        Choosing more than one shows people in any of them
      </p>
    </div>
  );
};

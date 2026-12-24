// Pick an active contact list for a campaign (docs/email-marketing-ses 2.3): name, source,
// consent date and size. Lists are imported on the Contact lists page (2.5).
import React from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import { formatIst } from "@/utils/ist";
import { formatCount } from "./audience";
import { MarketingErrorNotice } from "./MarketingErrorNotice";

export function ContactListPicker({
  value,
  onChange,
  disabled,
}: {
  value: string | null;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  const lists = useQuery({
    queryKey: ["marketing-contact-lists", "active"],
    queryFn: () => marketingAdminApi.listContactLists({ status: "active", limit: 100 }),
    staleTime: 60_000,
  });

  if (lists.isLoading) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading contact lists…
      </p>
    );
  }
  if (lists.error) return <MarketingErrorNotice error={marketingErrorOf(lists.error)} />;
  const items = lists.data?.items ?? [];
  if (!items.length) {
    return (
      <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
        No contact lists yet. Import one under Email marketing → Contact lists, with the consent details.
      </p>
    );
  }

  return (
    <div role="radiogroup" aria-label="Contact list" className="grid gap-2 sm:grid-cols-2">
      {items.map((list) => {
        const selected = list._id === value;
        return (
          <button
            key={list._id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(list._id)}
            data-testid="contact-list-option"
            className={cn(
              "flex flex-col gap-1 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed",
              selected ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/50"
            )}
          >
            <span className="flex items-start justify-between gap-2">
              <span className="font-medium">{list.name}</span>
              {selected && <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />}
            </span>
            <span className="text-xs text-muted-foreground">Source: {list.source || "—"}</span>
            <span className="text-xs text-muted-foreground">Consent: {formatIst(list.consentAt, "date")}</span>
            <span className="text-xs">
              <span className="font-medium tabular-nums">{formatCount(list.counts?.valid)}</span> valid of{" "}
              <span className="tabular-nums">{formatCount(list.counts?.total)}</span>
              {list.counts?.suppressed ? ` · ${formatCount(list.counts.suppressed)} suppressed` : ""}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// Email marketing (docs/email-marketing-ses 2.9, locked 48): a saved template's earlier
// saves (1.8 keeps the newest 50), newest first, 20 at a time. Picking one renders it
// (POST /render with that version's design) beside the list. Restore puts its name,
// subject, preheader and design into the editor as unsaved changes: nothing is saved, and
// the next save is a new version. The current version is marked and has no Restore.
import React, { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { History, Loader2, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import { cn } from "@/lib/utils";
import type { TemplateVersion } from "@/types/marketing";
import { EmailFrame } from "./EmailFrame";
import { MarketingErrorNotice } from "./MarketingErrorNotice";

const PAGE_SIZE = 20;

const formatWhen = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const versionsQueryKey = (templateId: string) => ["marketing-template-versions", templateId] as const;

function VersionPreview({
  templateId,
  version,
  current,
  dirty,
  onRestore,
}: {
  templateId: string;
  version: number;
  current: boolean;
  dirty: boolean;
  onRestore: (v: TemplateVersion) => void;
}) {
  const versionQuery = useQuery({
    queryKey: ["marketing-template-version", templateId, version],
    queryFn: () => marketingAdminApi.getTemplateVersion(templateId, version),
    staleTime: Infinity,
  });
  const data = versionQuery.data;
  const renderQuery = useQuery({
    queryKey: ["marketing-template-version-render", templateId, version],
    queryFn: () =>
      marketingAdminApi.render({ document: data!.document, subject: data!.subject, preheader: data!.preheader ?? "" }),
    enabled: !!data,
    staleTime: Infinity,
    retry: false,
  });

  const error = versionQuery.error ?? renderQuery.error;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3" data-testid="version-preview" data-version={version}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            Version {version} {current && <Badge variant="secondary">Current</Badge>}
          </p>
          {data && <p className="truncate text-sm text-muted-foreground">{data.subject}</p>}
        </div>
        {!current && (
          <Button size="sm" onClick={() => data && onRestore(data)} disabled={!data} data-testid="version-restore">
            <RotateCcw className="mr-1 h-4 w-4" /> Restore this version
          </Button>
        )}
      </div>
      {!current && dirty && (
        <p className="text-xs text-amber-700">Restoring replaces the unsaved changes in the editor.</p>
      )}
      {error ? (
        <MarketingErrorNotice error={marketingErrorOf(error)} />
      ) : renderQuery.data ? (
        <div className="min-h-0 flex-1 overflow-y-auto rounded-md border bg-slate-100 p-2">
          <EmailFrame html={renderQuery.data.html} width={600} fit title={`Version ${version}`} />
        </div>
      ) : (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Rendering…
        </div>
      )}
    </div>
  );
}

export function VersionHistoryDrawer({
  open,
  onOpenChange,
  templateId,
  currentVersion,
  dirty,
  onRestore,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templateId: string;
  /** The template's version now: marked, and not restorable. */
  currentVersion: number;
  /** The editor has unsaved changes (Restore replaces them). */
  dirty: boolean;
  onRestore: (v: TemplateVersion) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);

  const list = useInfiniteQuery({
    queryKey: versionsQueryKey(templateId),
    queryFn: ({ pageParam }) => marketingAdminApi.listTemplateVersions(templateId, { page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
    enabled: open,
    refetchOnWindowFocus: false,
  });
  const items = useMemo(() => list.data?.pages.flatMap((p) => p.items) ?? [], [list.data]);

  // Opening shows the newest version that isn't the one in the editor.
  useEffect(() => {
    if (!open) {
      setSelected(null);
      return;
    }
    if (selected === null && items.length) {
      setSelected((items.find((v) => v.version !== currentVersion) ?? items[0]).version);
    }
  }, [open, items, selected, currentVersion]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full max-w-full flex-col gap-3 p-4 sm:max-w-4xl sm:p-6"
        data-testid="history-sheet"
      >
        <SheetHeader className="pr-6 text-left">
          <SheetTitle className="flex items-center gap-2">
            <History className="h-5 w-5" /> Version history
          </SheetTitle>
          <SheetDescription>
            Each save, newest first (the newest 50 are kept). Restoring loads a version into the editor; nothing is saved until you
            press Save.
          </SheetDescription>
        </SheetHeader>
        {list.isError ? (
          <MarketingErrorNotice error={marketingErrorOf(list.error)} />
        ) : list.isPending ? (
          <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading versions…
          </div>
        ) : items.length === 0 ? (
          <p className="py-8 text-sm text-muted-foreground" data-testid="history-empty">
            No saved versions yet. From now on each save is kept here.
          </p>
        ) : (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 md:flex-row">
            <div className="flex max-h-[38vh] shrink-0 flex-col gap-1 overflow-y-auto md:max-h-none md:w-64" role="list">
              {items.map((v) => (
                <button
                  key={v.version}
                  type="button"
                  role="listitem"
                  onClick={() => setSelected(v.version)}
                  aria-current={selected === v.version || undefined}
                  data-testid={`version-row-${v.version}`}
                  className={cn(
                    "rounded-md border px-3 py-2 text-left text-sm transition-colors hover:bg-muted",
                    selected === v.version && "border-primary bg-muted"
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-semibold">v{v.version}</span>
                    {v.version === currentVersion && <Badge variant="secondary">Current</Badge>}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {formatWhen(v.savedAt)}
                    {v.savedByName ? ` · ${v.savedByName}` : ""}
                  </span>
                  <span className="block truncate text-xs">{v.subject}</span>
                </button>
              ))}
              {list.hasNextPage && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => list.fetchNextPage()}
                  disabled={list.isFetchingNextPage}
                  data-testid="history-more"
                >
                  {list.isFetchingNextPage && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Show older
                </Button>
              )}
            </div>
            {selected !== null && (
              <VersionPreview
                key={selected}
                templateId={templateId}
                version={selected}
                current={selected === currentVersion}
                dirty={dirty}
                onRestore={onRestore}
              />
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

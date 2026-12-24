// Email marketing (docs/email-marketing-ses 2.2): every template, with a preview. Create
// from a starter, edit, duplicate, archive and restore. /admin/marketing/templates
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, Copy, Loader2, MoreVertical, Pencil, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import { STARTERS, type StarterKey } from "@/features/email-builder/starters";
import { MarketingErrorNotice } from "@/components/admin/marketing/MarketingErrorNotice";
import { describeMarketingError } from "@/components/admin/marketing/marketingText";
import { TemplatePreview } from "@/components/admin/marketing/TemplatePreview";
import { MARKETING_PATHS, templateEditPath } from "@/components/admin/marketing/paths";
import type { MarketingTemplateStatus, MarketingTemplateSummary } from "@/types/marketing";
import { formatIst, formatRelativeIst } from "@/utils/ist";

const PAGE_SIZE = 20;
const NAME_MAX = 120;
const WIDE_QUERY = "(min-width: 1024px)";

/** True at Tailwind's `lg` and up, where the preview sits beside the table. */
function useWide(): boolean {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE_QUERY).matches);
  useEffect(() => {
    const mql = window.matchMedia(WIDE_QUERY);
    const onChange = () => setWide(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);
  return wide;
}

function NewTemplateDialog({
  open,
  onOpenChange,
  initialStarter,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialStarter: StarterKey;
}) {
  const navigate = useNavigate();
  const [starter, setStarter] = useState<StarterKey>(initialStarter);
  const [name, setName] = useState("");
  useEffect(() => {
    if (open) {
      setStarter(initialStarter);
      setName("");
    }
  }, [open, initialStarter]);

  const trimmed = name.trim();
  const create = () => {
    if (!trimmed || trimmed.length > NAME_MAX) return;
    const qs = new URLSearchParams({ starter, name: trimmed });
    navigate(`${MARKETING_PATHS.templates}/new?${qs.toString()}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>New template</DialogTitle>
          <DialogDescription>Pick a starting point. You can change everything in the editor.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Starter">
          {STARTERS.map((s) => (
            <button
              key={s.key}
              type="button"
              role="radio"
              aria-checked={starter === s.key}
              onClick={() => setStarter(s.key)}
              className={cn(
                "rounded-md border p-3 text-left transition-colors hover:bg-muted/60",
                starter === s.key ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-input"
              )}
            >
              <span className="block text-sm font-semibold">{s.label}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{s.description}</span>
            </button>
          ))}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new-template-name">Name</Label>
          <Input
            id="new-template-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && create()}
            placeholder="Weekly job alert"
            autoFocus
          />
          <p className={cn("text-xs", trimmed.length > NAME_MAX ? "text-destructive" : "text-muted-foreground")}>
            Only admins see the name. {trimmed.length}/{NAME_MAX}
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={create} disabled={!trimmed || trimmed.length > NAME_MAX}>
            Open the editor
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function TemplatesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const wide = useWide();

  const [status, setStatus] = useState<MarketingTemplateStatus>("active");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [newStarter, setNewStarter] = useState<StarterKey>("job_alert");
  const [toArchive, setToArchive] = useState<MarketingTemplateSummary | null>(null);
  const [params, setParams] = useSearchParams();

  // ?new=1 (the overview's quick action, 2.5) opens New template once, then leaves the address clean.
  useEffect(() => {
    if (params.get("new") !== "1") return;
    setNewOpen(true);
    const next = new URLSearchParams(params);
    next.delete("new");
    setParams(next, { replace: true });
  }, [params, setParams]);

  // Search waits 300 ms after the last key.
  useEffect(() => {
    const id = window.setTimeout(() => setSearch(searchText.trim()), 300);
    return () => window.clearTimeout(id);
  }, [searchText]);
  useEffect(() => setPage(1), [status, search]);

  const filters = { status, search, page, limit: PAGE_SIZE };
  const list = useQuery({
    queryKey: ["marketing-templates", filters],
    queryFn: () => marketingAdminApi.listTemplates(filters),
    placeholderData: keepPreviousData,
  });
  const items = useMemo(() => list.data?.items ?? [], [list.data]);
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // On a wide screen the first row is previewed until the admin picks another.
  useEffect(() => {
    if (!wide || list.isPlaceholderData) return;
    if (!items.length) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !items.some((t) => t._id === selectedId)) setSelectedId(items[0]._id);
  }, [wide, items, selectedId, list.isPlaceholderData]);

  const selected = items.find((t) => t._id === selectedId) ?? null;

  const afterChange = () => queryClient.invalidateQueries({ queryKey: ["marketing-templates"] });
  const onError = (err: unknown) => toast.error(describeMarketingError(marketingErrorOf(err)));

  const duplicate = useMutation({
    mutationFn: (t: MarketingTemplateSummary) => marketingAdminApi.duplicateTemplate(t._id),
    onSuccess: (copy) => {
      afterChange();
      queryClient.setQueryData(["marketing-template", copy._id], copy);
      toast.success(`Made "${copy.name}"`);
      navigate(templateEditPath(copy._id));
    },
    onError,
  });
  const archive = useMutation({
    mutationFn: (t: MarketingTemplateSummary) => marketingAdminApi.archiveTemplate(t._id),
    onSuccess: (t) => {
      afterChange();
      queryClient.setQueryData(["marketing-template", t._id], t);
      setToArchive(null);
      toast.success(`Archived "${t.name}"`);
    },
    onError,
  });
  const restore = useMutation({
    mutationFn: (t: MarketingTemplateSummary) => marketingAdminApi.unarchiveTemplate(t._id),
    onSuccess: (t) => {
      afterChange();
      queryClient.setQueryData(["marketing-template", t._id], t);
      toast.success(`Restored "${t.name}"`);
    },
    onError,
  });

  const openRow = (t: MarketingTemplateSummary) => {
    setSelectedId(t._id);
    if (!wide) setSheetOpen(true);
  };
  const startNew = (starter: StarterKey) => {
    setNewStarter(starter);
    setNewOpen(true);
  };

  const noTemplatesAtAll = !list.isLoading && total === 0 && !search && status === "active";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-sans font-extrabold tracking-tight">Templates</h1>
          <p className="mt-1 text-muted-foreground">Email designs for campaigns. A campaign keeps its own copy once it sends.</p>
        </div>
        <Button onClick={() => startNew("job_alert")}>
          <Plus className="mr-1 h-4 w-4" /> New template
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={status} onValueChange={(v) => setStatus(v as MarketingTemplateStatus)}>
          <TabsList>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="archived">Archived</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search by name"
            aria-label="Search templates by name"
            className="pl-9"
          />
        </div>
      </div>

      {list.isError ? (
        <MarketingErrorNotice error={marketingErrorOf(list.error)} />
      ) : noTemplatesAtAll ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
            <p className="text-muted-foreground" data-testid="templates-empty">
              No templates yet — start from a Job alert or Newsletter.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => startNew("job_alert")}>Start from Job alert</Button>
              <Button variant="outline" onClick={() => startNew("newsletter")}>
                Start from Newsletter
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_420px]">
          <Card className="min-w-0 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden w-20 sm:table-cell">Version</TableHead>
                  <TableHead className="w-32">Updated</TableHead>
                  <TableHead className="hidden w-32 md:table-cell lg:hidden xl:table-cell">Last used</TableHead>
                  <TableHead className="w-12">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.isLoading &&
                  Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={5}>
                        <Skeleton className="h-9 w-full" />
                      </TableCell>
                    </TableRow>
                  ))}
                {!list.isLoading && items.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                      {search ? `No templates match "${search}".` : status === "archived" ? "No archived templates." : "No templates."}
                    </TableCell>
                  </TableRow>
                )}
                {items.map((t) => (
                  <TableRow
                    key={t._id}
                    data-testid="template-row"
                    data-selected={t._id === selectedId || undefined}
                    onClick={() => openRow(t)}
                    className={cn("cursor-pointer", wide && t._id === selectedId && "bg-muted/70 hover:bg-muted/70")}
                  >
                    <TableCell className="max-w-0">
                      <p className="truncate font-medium">{t.name}</p>
                      <p className="truncate text-xs text-muted-foreground" title={t.subject}>
                        {t.subject}
                      </p>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">v{t.version}</TableCell>
                    <TableCell className="text-sm text-muted-foreground" title={formatIst(t.updatedAt)}>
                      {formatRelativeIst(t.updatedAt)}
                    </TableCell>
                    <TableCell
                      className="hidden text-sm text-muted-foreground md:table-cell lg:hidden xl:table-cell"
                      title={t.lastUsedAt ? formatIst(t.lastUsedAt) : undefined}
                    >
                      {t.lastUsedAt ? formatRelativeIst(t.lastUsedAt) : "Never"}
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${t.name}`}>
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => navigate(templateEditPath(t._id))}>
                            <Pencil className="mr-2 h-4 w-4" /> Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => duplicate.mutate(t)} disabled={duplicate.isPending}>
                            <Copy className="mr-2 h-4 w-4" /> Duplicate
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {t.status === "active" ? (
                            <DropdownMenuItem onSelect={() => setToArchive(t)}>
                              <Archive className="mr-2 h-4 w-4" /> Archive
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onSelect={() => restore.mutate(t)} disabled={restore.isPending}>
                              <ArchiveRestore className="mr-2 h-4 w-4" /> Restore
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {total > PAGE_SIZE && (
              <div className="flex items-center justify-between border-t px-4 py-3 text-sm text-muted-foreground">
                <span>
                  Page {page} of {pages} · {total} templates
                </span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    Previous
                  </Button>
                  <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                    Next
                  </Button>
                </div>
              </div>
            )}
          </Card>

          {wide && (
            <aside className="sticky top-20 hidden space-y-3 lg:block" aria-label="Template preview" data-testid="preview-pane">
              {selected ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{selected.name}</p>
                      <p className="text-xs text-muted-foreground">
                        v{selected.version} · updated {formatIst(selected.updatedAt, "short")}
                      </p>
                    </div>
                    {selected.status === "archived" && <Badge variant="secondary">Archived</Badge>}
                    <Button size="sm" variant="outline" onClick={() => navigate(templateEditPath(selected._id))}>
                      <Pencil className="mr-1 h-4 w-4" /> Edit
                    </Button>
                  </div>
                  <TemplatePreview
                    templateId={selected._id}
                    frameClassName="max-h-[calc(100vh-14rem)] overflow-y-auto"
                  />
                </>
              ) : (
                <Card>
                  <CardContent className="py-10 text-center text-sm text-muted-foreground">
                    Pick a template to preview it.
                  </CardContent>
                </Card>
              )}
            </aside>
          )}
        </div>
      )}

      {!wide && (
        <Sheet open={sheetOpen && !!selected} onOpenChange={setSheetOpen}>
          <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto px-4 pb-6">
            {selected && (
              <>
                <SheetHeader className="text-left">
                  <SheetTitle className="pr-6">{selected.name}</SheetTitle>
                  <SheetDescription>
                    v{selected.version} · updated {formatIst(selected.updatedAt, "short")}
                    {selected.status === "archived" ? " · archived" : ""}
                  </SheetDescription>
                </SheetHeader>
                <div className="mt-4 space-y-3">
                  <TemplatePreview templateId={selected._id} />
                  <Button className="w-full" onClick={() => navigate(templateEditPath(selected._id))}>
                    <Pencil className="mr-1 h-4 w-4" /> Edit
                  </Button>
                </div>
              </>
            )}
          </SheetContent>
        </Sheet>
      )}

      <NewTemplateDialog open={newOpen} onOpenChange={setNewOpen} initialStarter={newStarter} />

      <AlertDialog open={!!toArchive} onOpenChange={(o) => !o && !archive.isPending && setToArchive(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive "{toArchive?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              New campaigns can't use an archived template. Campaigns already sent keep their copy. You can restore it
              later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={archive.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                if (toArchive) archive.mutate(toArchive);
              }}
              disabled={archive.isPending}
            >
              {archive.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Archive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// Email marketing (docs/email-marketing-ses 2.2, 2.7): every template, as a list with a
// preview or as a grid of thumbnails, filtered by status, category and name. New template
// opens the starter gallery (lazy). Edit, duplicate, archive and restore.
// /admin/marketing/templates
import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  ArchiveRestore,
  Copy,
  LayoutGrid,
  List,
  Loader2,
  MoreVertical,
  Pencil,
  Plus,
  Search,
} from "lucide-react";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import { lazyWithReload } from "@/routes/lazyWithReload";
import { MarketingErrorNotice } from "@/components/admin/marketing/MarketingErrorNotice";
import { describeMarketingError } from "@/components/admin/marketing/marketingText";
import { TemplatePreview } from "@/components/admin/marketing/TemplatePreview";
import { templateEditPath } from "@/components/admin/marketing/paths";
import { useInView } from "@/components/admin/marketing/useInView";
import {
  MARKETING_TEMPLATE_CATEGORIES,
  TEMPLATE_CATEGORY_LABELS,
  type MarketingTemplateCategory,
  type MarketingTemplateStatus,
  type MarketingTemplateSummary,
} from "@/types/marketing";
import { formatIst, formatRelativeIst } from "@/utils/ist";

// The gallery brings react-dom/server and every starter: it loads when first opened.
const StarterGallery = lazyWithReload(() => import("@/components/admin/marketing/StarterGallery"));

const PAGE_SIZE = 20;
const WIDE_QUERY = "(min-width: 1024px)";
const VIEW_KEY = "fmj-admin:marketing-templates-view";
type View = "list" | "grid";

function readView(): View {
  try {
    return window.localStorage.getItem(VIEW_KEY) === "grid" ? "grid" : "list";
  } catch {
    return "list";
  }
}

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

function CategoryBadge({ category }: { category?: MarketingTemplateCategory | null }) {
  if (!category) return null;
  return (
    <Badge variant="secondary" className="shrink-0 font-normal" data-testid="category-chip">
      {TEMPLATE_CATEGORY_LABELS[category] ?? category}
    </Badge>
  );
}

function TemplateMenu({
  template: t,
  onEdit,
  onDuplicate,
  onArchive,
  onRestore,
  busy,
}: {
  template: MarketingTemplateSummary;
  onEdit: () => void;
  onDuplicate: () => void;
  onArchive: () => void;
  onRestore: () => void;
  busy: { duplicate: boolean; restore: boolean };
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${t.name}`}>
          <MoreVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil className="mr-2 h-4 w-4" /> Edit
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onDuplicate} disabled={busy.duplicate}>
          <Copy className="mr-2 h-4 w-4" /> Duplicate
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {t.status === "active" ? (
          <DropdownMenuItem onSelect={onArchive}>
            <Archive className="mr-2 h-4 w-4" /> Archive
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={onRestore} disabled={busy.restore}>
            <ArchiveRestore className="mr-2 h-4 w-4" /> Restore
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A grid card: the server render as a thumbnail (once in view), name, category, description. */
function TemplateGridCard({
  template: t,
  onOpen,
  menu,
}: {
  template: MarketingTemplateSummary;
  onOpen: () => void;
  menu: React.ReactNode;
}) {
  const [ref, seen] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className="flex flex-col overflow-hidden rounded-lg border bg-card" data-testid="template-card">
      <button
        type="button"
        onClick={onOpen}
        className="h-[240px] overflow-hidden border-b bg-slate-100 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Edit ${t.name}`}
      >
        {/* The frame would take the click (and open the email's links), as in the wizard's picker. */}
        <div className="pointer-events-none h-full" aria-hidden>
          {seen ? (
            <TemplatePreview templateId={t._id} showInboxLine={false} maxHeight={224} />
          ) : (
            <Skeleton className="h-full w-full rounded-none" />
          )}
        </div>
      </button>
      <div className="flex items-start gap-2 px-3 py-2.5">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex min-w-0 items-center gap-2">
            <p className="truncate text-sm font-semibold">{t.name}</p>
            {t.status === "archived" && <Badge variant="outline">Archived</Badge>}
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <CategoryBadge category={t.category} />
            <span title={formatIst(t.updatedAt)}>Updated {formatRelativeIst(t.updatedAt)}</span>
          </div>
          {t.description && (
            <p className="line-clamp-2 text-xs text-muted-foreground" data-testid="template-description">
              {t.description}
            </p>
          )}
        </div>
        {menu}
      </div>
    </div>
  );
}

export default function TemplatesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const wide = useWide();

  const [status, setStatus] = useState<MarketingTemplateStatus>("active");
  const [category, setCategory] = useState<MarketingTemplateCategory | null>(null);
  const [view, setViewState] = useState<View>(readView);
  const setView = (v: View) => {
    setViewState(v);
    try {
      window.localStorage.setItem(VIEW_KEY, v);
    } catch {
      // Private mode: the choice lasts until the page is left.
    }
  };
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  // Mounted from the first opening on, so closing keeps its animation.
  const [galleryMounted, setGalleryMounted] = useState(false);
  const [toArchive, setToArchive] = useState<MarketingTemplateSummary | null>(null);
  const [params, setParams] = useSearchParams();

  // ?new=1 (the overview's quick action, 2.5) opens New template once, then leaves the address clean.
  useEffect(() => {
    if (params.get("new") !== "1") return;
    setGalleryMounted(true);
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
  useEffect(() => setPage(1), [status, search, category]);

  const filters = { status, category, search, page, limit: PAGE_SIZE };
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
    if (!wide || view !== "list" || list.isPlaceholderData) return;
    if (!items.length) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !items.some((t) => t._id === selectedId)) setSelectedId(items[0]._id);
  }, [wide, view, items, selectedId, list.isPlaceholderData]);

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
  const startNew = () => {
    setGalleryMounted(true);
    setNewOpen(true);
  };
  const menuFor = (t: MarketingTemplateSummary) => (
    <TemplateMenu
      template={t}
      onEdit={() => navigate(templateEditPath(t._id))}
      onDuplicate={() => duplicate.mutate(t)}
      onArchive={() => setToArchive(t)}
      onRestore={() => restore.mutate(t)}
      busy={{ duplicate: duplicate.isPending, restore: restore.isPending }}
    />
  );
  const emptyText = search
    ? `No templates match "${search}".`
    : category
      ? `No ${status === "archived" ? "archived " : ""}${TEMPLATE_CATEGORY_LABELS[category]} templates.`
      : status === "archived"
        ? "No archived templates."
        : "No templates.";

  const noTemplatesAtAll = !list.isLoading && total === 0 && !search && !category && status === "active";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-sans font-extrabold tracking-tight">Templates</h1>
          <p className="mt-1 text-muted-foreground">Email designs for campaigns. A campaign keeps its own copy once it sends.</p>
        </div>
        <Button onClick={startNew}>
          <Plus className="mr-1 h-4 w-4" /> New template
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Tabs value={status} onValueChange={(v) => setStatus(v as MarketingTemplateStatus)}>
            <TabsList>
              <TabsTrigger value="active">Active</TabsTrigger>
              <TabsTrigger value="archived">Archived</TabsTrigger>
            </TabsList>
          </Tabs>
          <ToggleGroup
            type="single"
            value={view}
            onValueChange={(v) => v && setView(v as View)}
            aria-label="Show templates as"
            className="rounded-md border p-0.5"
          >
            <ToggleGroupItem value="list" aria-label="List" size="sm" className="h-8 px-2" data-testid="view-list">
              <List className="h-4 w-4" />
            </ToggleGroupItem>
            <ToggleGroupItem value="grid" aria-label="Grid" size="sm" className="h-8 px-2" data-testid="view-grid">
              <LayoutGrid className="h-4 w-4" />
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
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

      <div className="-mx-1 flex flex-wrap gap-1.5 px-1" role="radiogroup" aria-label="Category">
        {[null, ...MARKETING_TEMPLATE_CATEGORIES].map((c) => (
          <button
            key={c ?? "all"}
            type="button"
            role="radio"
            aria-checked={category === c}
            data-testid={`category-${c ?? "all"}`}
            onClick={() => setCategory(c)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              category === c
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-background text-muted-foreground hover:bg-muted"
            )}
          >
            {c ? TEMPLATE_CATEGORY_LABELS[c] : "All"}
          </button>
        ))}
      </div>

      {list.isError ? (
        <MarketingErrorNotice error={marketingErrorOf(list.error)} />
      ) : noTemplatesAtAll ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
            <p className="text-muted-foreground" data-testid="templates-empty">
              No templates yet. Start from one of the designed starters.
            </p>
            <Button onClick={startNew}>Browse starters</Button>
          </CardContent>
        </Card>
      ) : view === "grid" ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" data-testid="template-grid">
            {list.isLoading &&
              Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[320px] w-full" />)}
            {items.map((t) => (
              <TemplateGridCard
                key={t._id}
                template={t}
                onOpen={() => navigate(templateEditPath(t._id))}
                menu={menuFor(t)}
              />
            ))}
          </div>
          {!list.isLoading && items.length === 0 && (
            <Card>
              <CardContent className="py-10 text-center text-muted-foreground">{emptyText}</CardContent>
            </Card>
          )}
          {total > PAGE_SIZE && (
            <div className="flex items-center justify-between text-sm text-muted-foreground">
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
        </div>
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
                      {emptyText}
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
                      <div className="flex min-w-0 items-center gap-2">
                        <p className="truncate font-medium">{t.name}</p>
                        <CategoryBadge category={t.category} />
                      </div>
                      <p className="truncate text-xs text-muted-foreground" title={t.subject}>
                        {t.subject}
                      </p>
                      {t.description && (
                        <p
                          className="truncate text-xs italic text-muted-foreground/80"
                          title={t.description}
                          data-testid="template-description"
                        >
                          {t.description}
                        </p>
                      )}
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
                    <TableCell onClick={(e) => e.stopPropagation()}>{menuFor(t)}</TableCell>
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

          {wide && view === "list" && (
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

      {galleryMounted && (
        <Suspense fallback={null}>
          <StarterGallery open={newOpen} onOpenChange={setNewOpen} />
        </Suspense>
      )}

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

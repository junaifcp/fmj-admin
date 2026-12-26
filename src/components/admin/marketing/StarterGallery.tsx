// New template: a gallery of designed starters, built from the brand kit, and the admin's
// own templates to start from (docs/email-marketing-ses 2.7, locked 48). Lazy: it brings
// react-dom/server for the thumbnails. Picking one opens the editor at
// templates/new?starter=<key>&theme=<theme>&name=… or templates/new?from=<id>&name=…;
// nothing is saved until Create template.
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Info, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import {
  STARTERS,
  starterContent,
  themeOf,
  type BrandKitFields,
  type Starter,
  type StarterGroup,
} from "@/features/email-builder/starters";
import type { MarketingTemplateSummary } from "@/types/marketing";
import { EmailFrame } from "./EmailFrame";
import { MarketingErrorNotice } from "./MarketingErrorNotice";
import { MARKETING_PATHS } from "./paths";
import { starterHtml } from "./starterHtml";
import { TemplatePreview } from "./TemplatePreview";
import { useBrandKit } from "./useBrandKit";
import { useInView } from "./useInView";

const NAME_MAX = 120;
const MINE_PAGE_SIZE = 24;

type Tab = "all" | Exclude<StarterGroup, "basics"> | "mine";
const TABS: { key: Tab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "candidates", label: "Candidates" },
  { key: "employers", label: "Employers" },
  { key: "events", label: "Events" },
  { key: "occasions", label: "Occasions" },
  { key: "mine", label: "My templates" },
];

type Picked = { kind: "starter"; starter: Starter } | { kind: "template"; template: MarketingTemplateSummary };

/** A starter drawn in the browser once its card comes into view. */
function StarterThumb({
  starter,
  brand,
  theme,
  maxHeight,
}: {
  starter: Starter;
  brand: BrandKitFields;
  theme?: string | null;
  maxHeight?: number;
}) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const html = useMemo(() => (seen ? starterHtml(starter, brand, theme) : ""), [seen, starter, brand, theme]);
  return (
    <div
      ref={ref}
      className="overflow-hidden bg-slate-100"
      style={maxHeight ? { height: maxHeight } : undefined}
      data-testid="starter-thumb"
      data-rendered={html ? "1" : undefined}
    >
      {html ? (
        <EmailFrame html={html} width={600} fit maxHeight={maxHeight} title={`${starter.label} preview`} />
      ) : (
        <Skeleton className="h-full min-h-[200px] w-full rounded-none" />
      )}
    </div>
  );
}

function ThemeChips({
  starter,
  value,
  onChange,
}: {
  starter: Starter;
  value: string | null | undefined;
  onChange: (theme: string) => void;
}) {
  if (!starter.themes?.length) return null;
  const current = themeOf(starter, value)?.key;
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={`${starter.label} theme`}>
      {starter.themes.map((t) => (
        <button
          key={t.key}
          type="button"
          role="radio"
          aria-checked={current === t.key}
          data-testid={`theme-${t.key}`}
          onClick={(e) => {
            e.stopPropagation();
            onChange(t.key);
          }}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
            current === t.key ? "border-primary bg-primary/10 text-foreground" : "border-input hover:bg-muted"
          )}
        >
          <span className="h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: t.swatch }} />
          {t.label}
        </button>
      ))}
    </div>
  );
}

function StarterCard({
  starter,
  brand,
  theme,
  onTheme,
  onPick,
}: {
  starter: Starter;
  brand: BrandKitFields;
  theme: string | null | undefined;
  onTheme: (theme: string) => void;
  onPick: () => void;
}) {
  return (
    <div
      className="group flex flex-col overflow-hidden rounded-lg border bg-card transition-shadow hover:shadow-md"
      data-testid="starter-card"
      data-starter={starter.key}
    >
      <button
        type="button"
        onClick={onPick}
        className="flex flex-1 flex-col text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Use ${starter.label}`}
      >
        {/* The frame would take the click (and open the email's links): the card picks. */}
        <div className="pointer-events-none border-b" aria-hidden>
          <StarterThumb starter={starter} brand={brand} theme={theme} maxHeight={280} />
        </div>
        <div className="space-y-0.5 px-3 pt-2.5">
          <p className="text-sm font-semibold">{starter.label}</p>
          <p className="line-clamp-2 text-xs text-muted-foreground">{starter.description}</p>
        </div>
      </button>
      <div className="px-3 pb-3 pt-2">
        <ThemeChips starter={starter} value={theme} onChange={onTheme} />
      </div>
    </div>
  );
}

function TemplateCard({ template, onPick }: { template: MarketingTemplateSummary; onPick: () => void }) {
  const [ref, seen] = useInView<HTMLButtonElement>();
  return (
    <button
      ref={ref}
      type="button"
      onClick={onPick}
      data-testid="mine-card"
      className="flex flex-col overflow-hidden rounded-lg border bg-card text-left transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={`Start from ${template.name}`}
    >
      <div className="pointer-events-none h-[240px] overflow-hidden border-b bg-slate-100" aria-hidden>
        {seen ? (
          <TemplatePreview templateId={template._id} showInboxLine={false} maxHeight={224} />
        ) : (
          <Skeleton className="h-full w-full rounded-none" />
        )}
      </div>
      <div className="space-y-0.5 px-3 py-2.5">
        <p className="truncate text-sm font-semibold">{template.name}</p>
        <p className="truncate text-xs text-muted-foreground" title={template.subject}>
          {template.subject}
        </p>
      </div>
    </button>
  );
}

function MyTemplates({ active, onPick }: { active: boolean; onPick: (t: MarketingTemplateSummary) => void }) {
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const id = window.setTimeout(() => setSearch(searchText.trim()), 300);
    return () => window.clearTimeout(id);
  }, [searchText]);
  useEffect(() => setPage(1), [search]);

  const filters = { status: "active" as const, search, page, limit: MINE_PAGE_SIZE };
  const list = useQuery({
    queryKey: ["marketing-templates", filters],
    queryFn: () => marketingAdminApi.listTemplates(filters),
    placeholderData: keepPreviousData,
    enabled: active,
  });
  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / MINE_PAGE_SIZE));

  return (
    <div className="space-y-4">
      <div className="relative sm:w-72">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Search your templates"
          aria-label="Search your templates"
          className="pl-9"
        />
      </div>
      {list.isError ? (
        <MarketingErrorNotice error={marketingErrorOf(list.error)} />
      ) : list.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-[290px] w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground" data-testid="mine-empty">
          {search ? `No active templates match "${search}".` : "No active templates yet."}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((t) => (
            <TemplateCard key={t._id} template={t} onPick={() => onPick(t)} />
          ))}
        </div>
      )}
      {total > MINE_PAGE_SIZE && (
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
  );
}

function PickedView({
  picked,
  brand,
  theme,
  onTheme,
  onBack,
  onOpen,
}: {
  picked: Picked;
  brand: BrandKitFields;
  theme: string | null | undefined;
  onTheme: (theme: string) => void;
  onBack: () => void;
  onOpen: (name: string) => void;
}) {
  const initialName = picked.kind === "starter" ? picked.starter.label : `Copy of ${picked.template.name}`;
  const [name, setName] = useState(initialName.slice(0, NAME_MAX));
  const trimmed = name.trim();
  const valid = !!trimmed && trimmed.length <= NAME_MAX;
  const content = picked.kind === "starter" ? starterContent(picked.starter, brand, { theme }) : null;
  const open = () => valid && onOpen(trimmed);

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
      <div className="space-y-4 lg:order-2" data-testid="picked-form">
        <Button variant="ghost" size="sm" className="-ml-2" onClick={onBack}>
          <ArrowLeft className="mr-1 h-4 w-4" /> {picked.kind === "starter" ? "All starters" : "My templates"}
        </Button>
        <div>
          <p className="font-semibold">{picked.kind === "starter" ? picked.starter.label : picked.template.name}</p>
          <p className="text-sm text-muted-foreground">
            {picked.kind === "starter" ? picked.starter.description : picked.template.subject}
          </p>
        </div>
        {picked.kind === "starter" && (
          <ThemeChips starter={picked.starter} value={theme} onChange={onTheme} />
        )}
        {content && (content.subject || content.preheader) && (
          <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
            <p className="truncate font-medium" title={content.subject}>
              {content.subject || "(no subject)"}
            </p>
            {content.preheader && (
              <p className="truncate text-xs text-muted-foreground" title={content.preheader}>
                {content.preheader}
              </p>
            )}
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="gallery-template-name">Name</Label>
          <Input
            id="gallery-template-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && open()}
            autoFocus
          />
          <p className={cn("text-xs", trimmed.length > NAME_MAX ? "text-destructive" : "text-muted-foreground")}>
            Only admins see the name. {trimmed.length}/{NAME_MAX}
          </p>
        </div>
        <Button className="w-full" onClick={open} disabled={!valid}>
          Open the editor
        </Button>
        <p className="text-xs text-muted-foreground">Nothing is saved until you press Create template in the editor.</p>
      </div>
      <div className="min-w-0 rounded-md border bg-slate-100 p-2 lg:order-1" data-testid="picked-preview">
        {picked.kind === "starter" ? (
          <StarterThumb starter={picked.starter} brand={brand} theme={theme} />
        ) : (
          <TemplatePreview templateId={picked.template._id} />
        )}
      </div>
    </div>
  );
}

export default function StarterGallery({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const { brand, isLoading: brandLoading, isError: brandError } = useBrandKit();
  const [tab, setTab] = useState<Tab>("all");
  const [picked, setPicked] = useState<Picked | null>(null);
  const [themes, setThemes] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) setPicked(null);
  }, [open]);

  const shown = tab === "all" ? STARTERS : STARTERS.filter((s) => s.group === tab);
  const setTheme = (key: string) => (theme: string) => setThemes((t) => ({ ...t, [key]: theme }));

  const openEditor = (name: string) => {
    if (!picked) return;
    const qs = new URLSearchParams();
    if (picked.kind === "starter") {
      qs.set("starter", picked.starter.key);
      const theme = themeOf(picked.starter, themes[picked.starter.key]);
      if (theme) qs.set("theme", theme.key);
    } else {
      qs.set("from", picked.template._id);
    }
    qs.set("name", name);
    onOpenChange(false);
    navigate(`${MARKETING_PATHS.templates}/new?${qs.toString()}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex h-[100dvh] max-h-[100dvh] w-full max-w-none flex-col gap-0 overflow-hidden rounded-none p-0 sm:h-[90vh] sm:max-h-[90vh] sm:max-w-5xl sm:rounded-lg"
        data-testid="starter-gallery"
      >
        <DialogHeader className="space-y-1 border-b px-4 pb-3 pt-4 text-left sm:px-6">
          <DialogTitle>New template</DialogTitle>
          <DialogDescription>Pick a design to start from. You can change everything in the editor.</DialogDescription>
          {brandError && (
            <p className="flex items-center gap-1.5 text-xs text-amber-700" data-testid="brand-fallback-note">
              <Info className="h-3.5 w-3.5" /> Brand kit couldn't load; using the default look.
            </p>
          )}
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {picked ? (
            <PickedView
              key={picked.kind === "starter" ? picked.starter.key : picked.template._id}
              picked={picked}
              brand={brand}
              theme={picked.kind === "starter" ? themes[picked.starter.key] : null}
              onTheme={picked.kind === "starter" ? setTheme(picked.starter.key) : () => undefined}
              onBack={() => setPicked(null)}
              onOpen={openEditor}
            />
          ) : (
            <div className="space-y-4">
              <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
                  <TabsList>
                    {TABS.map((t) => (
                      <TabsTrigger key={t.key} value={t.key} data-testid={`gallery-tab-${t.key}`}>
                        {t.label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </div>
              {tab === "mine" ? (
                <MyTemplates active={tab === "mine"} onPick={(template) => setPicked({ kind: "template", template })} />
              ) : brandLoading ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} className="h-[360px] w-full" />
                  ))}
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="starter-grid">
                  {shown.map((s) => (
                    <StarterCard
                      key={s.key}
                      starter={s}
                      brand={brand}
                      theme={themes[s.key]}
                      onTheme={setTheme(s.key)}
                      onPick={() => setPicked({ kind: "starter", starter: s })}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

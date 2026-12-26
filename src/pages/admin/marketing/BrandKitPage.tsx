// Email marketing → Brand kit (docs/email-marketing-ses 2.7, locked 48): the logo, colours,
// font, button style, website, social links (icons drawn in the browser) and sign-off that
// new starters and sections are built from. The sample on the right is the Welcome starter
// rendered from the form as it is now. Saving changes no saved template or campaign.
// /admin/marketing/brand
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ImagePlus, Loader2, Plus, Save, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { FONT_FAMILIES } from "@/features/email-builder/documents/blocks/helpers/fontFamily";
import {
  BRAND_BUTTON_STYLES,
  BRAND_COLOR_KEYS,
  BRAND_SOCIAL_NETWORKS,
  brandFieldsOf,
  contrastRatio,
  DEFAULT_BRAND,
  HEX_COLOR,
  LOGO_WIDTH_MAX,
  LOGO_WIDTH_MIN,
  SIGN_OFF_MAX,
  SOCIAL_LABELS,
  starterContent,
  starterFor,
  type BrandButtonStyle,
  type BrandColorKey,
  type BrandFontFamily,
  type BrandKitFields,
  type BrandSocialNetwork,
} from "@/features/email-builder/starters";
import { EmailFrame } from "@/components/admin/marketing/EmailFrame";
import { LeaveGuardDialog } from "@/components/admin/marketing/LeaveGuardDialog";
import { MarketingErrorNotice } from "@/components/admin/marketing/MarketingErrorNotice";
import { makeSocialIcon, SOCIAL_ICON_SIZE } from "@/components/admin/marketing/brandIcons";
import { documentHtml } from "@/components/admin/marketing/starterHtml";
import { describeMarketingError, fieldErrorsOf, stableStringify } from "@/components/admin/marketing/marketingText";
import { BRAND_KIT_QUERY_KEY } from "@/components/admin/marketing/useBrandKit";
import { formatIst } from "@/utils/ist";

const ALT_MAX = 100;
const IMAGE_TYPES = "image/png,image/jpeg,image/gif,image/webp";

const COLOR_LABELS: Record<BrandColorKey, { label: string; hint: string }> = {
  primary: { label: "Primary", hint: "Header stripe, headings, buttons and bands" },
  accent: { label: "Accent", hint: "Highlight buttons and offer boxes" },
  text: { label: "Text", hint: "Body text" },
  muted: { label: "Muted", hint: "Small print and labels" },
  backdrop: { label: "Backdrop", hint: "Around the email" },
  canvas: { label: "Canvas", hint: "Behind the content" },
};

const BUTTON_LABELS: Record<BrandButtonStyle, string> = {
  rectangle: "Rectangle",
  rounded: "Rounded",
  pill: "Pill",
};
const BUTTON_RADIUS: Record<BrandButtonStyle, string> = { rectangle: "0", rounded: "6px", pill: "999px" };

const isHttps = (url: string) => {
  if (!/^https:\/\/\S+$/i.test(url)) return false;
  try {
    return !!new URL(url).hostname;
  } catch {
    return false;
  }
};

/** What is wrong with the form, by path (the API's own paths). */
function validate(kit: BrandKitFields): Record<string, string> {
  const errors: Record<string, string> = {};
  if (kit.logo.url && !isHttps(kit.logo.url)) errors["logo.url"] = "Use an https link, or upload the logo.";
  if (kit.logo.alt.trim().length > ALT_MAX) errors["logo.alt"] = `At most ${ALT_MAX} characters`;
  for (const key of BRAND_COLOR_KEYS) {
    if (!HEX_COLOR.test(kit.colors[key])) errors[`colors.${key}`] = "Use a colour like #051E3A";
  }
  if (!isHttps(kit.websiteUrl)) errors.websiteUrl = "Use a full https link, like https://fitmyjob.com";
  kit.socials.forEach((s, i) => {
    if (!isHttps(s.url)) errors[`socials.${i}.url`] = "Use a full https link";
  });
  if (kit.signOff.trim().length > SIGN_OFF_MAX) errors.signOff = `At most ${SIGN_OFF_MAX} characters`;
  return errors;
}

/** The pixel size of an image file, for the library (0 × 0 when the browser can't tell). */
async function imageSize(file: File): Promise<{ width: number; height: number }> {
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return { width: 0, height: 0 };
  }
}

function uploadErrorText(err: unknown): string {
  const e = marketingErrorOf(err);
  return e.code === "MARKETING_NOT_CONFIGURED"
    ? "Image upload isn't set up yet (the CDN address is missing on the server). Paste an https link instead."
    : describeMarketingError(e);
}

function FieldError({ text }: { text?: string }) {
  if (!text) return null;
  return <p className="text-xs text-destructive">{text}</p>;
}

function ColorField({
  name,
  value,
  error,
  onChange,
}: {
  name: BrandColorKey;
  value: string;
  error?: string;
  onChange: (v: string) => void;
}) {
  const valid = HEX_COLOR.test(value);
  return (
    <div className="space-y-1">
      <Label htmlFor={`color-${name}`}>{COLOR_LABELS[name].label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${COLOR_LABELS[name].label} colour picker`}
          value={valid ? value.toLowerCase() : "#000000"}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-9 w-11 shrink-0 cursor-pointer rounded-md border bg-background p-1"
        />
        <Input
          id={`color-${name}`}
          value={value}
          onChange={(e) => onChange(e.target.value.trim())}
          maxLength={7}
          aria-invalid={!!error || undefined}
          className="font-mono uppercase"
          data-testid={`color-${name}`}
        />
      </div>
      <p className="text-xs text-muted-foreground">{COLOR_LABELS[name].hint}</p>
      <FieldError text={error} />
    </div>
  );
}

export default function BrandKitPage() {
  const queryClient = useQueryClient();
  const kitQuery = useQuery({
    queryKey: BRAND_KIT_QUERY_KEY,
    queryFn: () => marketingAdminApi.getBrandKit(),
    // Read again on every opening: another admin may have changed it.
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
  });
  const saved = kitQuery.data;

  const [form, setForm] = useState<BrandKitFields | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [iconProgress, setIconProgress] = useState<string | null>(null);
  const [newNetwork, setNewNetwork] = useState<BrandSocialNetwork | "">("");
  const logoInput = useRef<HTMLInputElement | null>(null);

  // Fill the form from the first fresh read; a later refetch never overwrites edits.
  useEffect(() => {
    if (!saved || form || !kitQuery.isFetchedAfterMount) return;
    const fields = brandFieldsOf(saved);
    setForm(fields);
    setSavedSnapshot(stableStringify(fields));
  }, [saved, form, kitQuery.isFetchedAfterMount]);

  const errors = useMemo(() => (form ? validate(form) : {}), [form]);
  const dirty = !!form && stableStringify(brandFieldsOf(form)) !== savedSnapshot;

  const save = useMutation({
    mutationFn: (kit: BrandKitFields) => marketingAdminApi.updateBrandKit(kit),
    onSuccess: (kit) => {
      queryClient.setQueryData(BRAND_KIT_QUERY_KEY, kit);
      const fields = brandFieldsOf(kit);
      setForm(fields);
      setSavedSnapshot(stableStringify(fields));
      toast.success("Brand kit saved. New emails use it from now on.");
    },
    onError: (err) => toast.error(describeMarketingError(marketingErrorOf(err))),
  });
  const serverErrors = fieldErrorsOf(save.isError ? marketingErrorOf(save.error) : null);
  const errorOf = (path: string) => errors[path] ?? serverErrors[path];

  const guard = useUnsavedChangesGuard(dirty && !save.isPending);

  const update = (fn: (k: BrandKitFields) => BrandKitFields) => setForm((f) => (f ? fn(f) : f));
  const setColor = (key: BrandColorKey, value: string) =>
    update((k) => ({ ...k, colors: { ...k.colors, [key]: value } }));

  // The sample: the Welcome starter from the form, with any half-typed colour left as saved.
  const sampleHtml = useMemo(() => {
    if (!form) return "";
    const fallback = saved ?? DEFAULT_BRAND;
    const colors = { ...form.colors };
    for (const key of BRAND_COLOR_KEYS) if (!HEX_COLOR.test(colors[key])) colors[key] = fallback.colors[key];
    const brand: BrandKitFields = {
      ...form,
      colors,
      logo: { ...form.logo, url: form.logo.url && isHttps(form.logo.url) ? form.logo.url : "" },
      websiteUrl: isHttps(form.websiteUrl) ? form.websiteUrl : fallback.websiteUrl,
    };
    return documentHtml(starterContent(starterFor("welcome"), brand).document);
  }, [form, saved]);

  const uploadLogo = async (file: File) => {
    setUploadingLogo(true);
    try {
      const size = await imageSize(file);
      const image = await marketingAdminApi.uploadImage(file, size);
      update((k) => ({ ...k, logo: { ...k.logo, url: image.url } }));
      toast.success("Logo uploaded");
    } catch (err) {
      toast.error(uploadErrorText(err));
    } finally {
      setUploadingLogo(false);
      if (logoInput.current) logoInput.current.value = "";
    }
  };

  const makeIcons = async () => {
    if (!form || !form.socials.length) return;
    const color = HEX_COLOR.test(form.colors.primary) ? form.colors.primary : DEFAULT_BRAND.colors.primary;
    const failed: string[] = [];
    let made = 0;
    for (const [i, s] of form.socials.entries()) {
      setIconProgress(`Making icons ${i + 1}/${form.socials.length}`);
      try {
        const file = await makeSocialIcon(s.network, color);
        const image = await marketingAdminApi.uploadImage(file, { width: SOCIAL_ICON_SIZE, height: SOCIAL_ICON_SIZE });
        update((k) => ({
          ...k,
          socials: k.socials.map((x) => (x.network === s.network ? { ...x, iconUrl: image.url } : x)),
        }));
        made += 1;
      } catch {
        failed.push(SOCIAL_LABELS[s.network]);
      }
    }
    setIconProgress(null);
    if (made) toast.success(`Made ${made} icon${made > 1 ? "s" : ""}. Save to keep them.`);
    if (failed.length) {
      toast.warning(`${failed.join(", ")}: the icon couldn't be uploaded, so the email shows a text link.`);
    }
  };

  const used = new Set(form?.socials.map((s) => s.network) ?? []);
  const free = BRAND_SOCIAL_NETWORKS.filter((n) => !used.has(n));
  const textContrast = form ? contrastRatio(form.colors.text, form.colors.canvas) : 21;
  const buttonContrast = form ? contrastRatio("#FFFFFF", form.colors.primary) : 21;
  const hasErrors = Object.keys(errors).length > 0;

  if (kitQuery.isError && !form) {
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-sans font-extrabold tracking-tight">Brand kit</h1>
        <MarketingErrorNotice error={marketingErrorOf(kitQuery.error)} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-sans font-extrabold tracking-tight">Brand kit</h1>
          <p className="mt-1 text-muted-foreground">
            The logo, colours and links new emails are built from.
          </p>
          {saved && (
            <p className="mt-1 text-xs text-muted-foreground" data-testid="brand-saved-line">
              {saved.saved && saved.updatedAt
                ? `Last saved ${formatIst(saved.updatedAt, "short")}${saved.updatedByName ? ` by ${saved.updatedByName}` : ""}.`
                : "Not saved yet: these are the defaults."}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {dirty && (
            <span className="text-xs text-amber-700" data-testid="dirty-marker">
              Unsaved changes
            </span>
          )}
          <Button
            onClick={() => form && save.mutate(brandFieldsOf(form))}
            disabled={!form || !dirty || hasErrors || save.isPending || uploadingLogo || !!iconProgress}
          >
            {save.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />}
            Save
          </Button>
        </div>
      </div>

      <p className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900" data-testid="brand-scope-note">
        Changes apply to new emails. Saved templates keep their look until you use Apply brand in the editor.
      </p>

      {!form ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-[600px] w-full" />
          <Skeleton className="h-[600px] w-full" />
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-4" data-testid="brand-form">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Logo</CardTitle>
                <CardDescription>Shown at the top of every new email, linked to the website.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex h-20 w-32 items-center justify-center overflow-hidden rounded-md border bg-slate-50">
                    {form.logo.url && isHttps(form.logo.url) ? (
                      <img src={form.logo.url} alt={form.logo.alt || "Logo"} className="max-h-16 max-w-28 object-contain" />
                    ) : (
                      <span className="text-xs text-muted-foreground">No logo</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={logoInput}
                      type="file"
                      accept={IMAGE_TYPES}
                      className="hidden"
                      data-testid="logo-file"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void uploadLogo(file);
                      }}
                    />
                    <Button variant="outline" size="sm" onClick={() => logoInput.current?.click()} disabled={uploadingLogo}>
                      {uploadingLogo ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <ImagePlus className="mr-1 h-4 w-4" />}
                      Upload
                    </Button>
                    {form.logo.url && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => update((k) => ({ ...k, logo: { ...k.logo, url: "" } }))}
                      >
                        <X className="mr-1 h-4 w-4" /> Remove
                      </Button>
                    )}
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="logo-url">Logo link</Label>
                  <Input
                    id="logo-url"
                    value={form.logo.url}
                    onChange={(e) => update((k) => ({ ...k, logo: { ...k.logo, url: e.target.value.trim() } }))}
                    placeholder="https://cdn.fitmyjob.com/…"
                    aria-invalid={!!errorOf("logo.url") || undefined}
                    data-testid="logo-url"
                  />
                  <FieldError text={errorOf("logo.url")} />
                  <p className="text-xs text-muted-foreground">Empty: the email shows the name as text instead.</p>
                </div>
                <div className="space-y-1">
                  <Label>Width: {form.logo.width} px</Label>
                  <Slider
                    value={[form.logo.width]}
                    min={LOGO_WIDTH_MIN}
                    max={LOGO_WIDTH_MAX}
                    step={2}
                    onValueChange={([w]) => update((k) => ({ ...k, logo: { ...k.logo, width: w } }))}
                    aria-label="Logo width"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="logo-alt">Alt text</Label>
                  <Input
                    id="logo-alt"
                    value={form.logo.alt}
                    onChange={(e) => update((k) => ({ ...k, logo: { ...k.logo, alt: e.target.value } }))}
                    placeholder="FitMyJob"
                    maxLength={ALT_MAX + 20}
                  />
                  <FieldError text={errorOf("logo.alt")} />
                  <p className="text-xs text-muted-foreground">Read out by screen readers, and shown when images are off.</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Colours</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-4 sm:grid-cols-2">
                  {BRAND_COLOR_KEYS.map((key) => (
                    <ColorField
                      key={key}
                      name={key}
                      value={form.colors[key]}
                      error={errorOf(`colors.${key}`)}
                      onChange={(v) => setColor(key, v)}
                    />
                  ))}
                </div>
                {HEX_COLOR.test(form.colors.text) && HEX_COLOR.test(form.colors.canvas) && textContrast < 4.5 && (
                  <p className="flex items-start gap-1.5 text-xs text-amber-700" data-testid="contrast-text">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Text on the canvas is hard to read ({textContrast.toFixed(1)}:1; aim for 4.5:1 or more).
                  </p>
                )}
                {HEX_COLOR.test(form.colors.primary) && buttonContrast < 4.5 && (
                  <p className="flex items-start gap-1.5 text-xs text-amber-700" data-testid="contrast-primary">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    White on the primary colour is hard to read ({buttonContrast.toFixed(1)}:1). New emails switch to
                    dark text there.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Font and buttons</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1">
                  <Label htmlFor="brand-font">Font</Label>
                  <Select
                    value={form.fontFamily}
                    onValueChange={(v) => update((k) => ({ ...k, fontFamily: v as BrandFontFamily }))}
                  >
                    <SelectTrigger id="brand-font">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FONT_FAMILIES.map((f) => (
                        <SelectItem key={f.key} value={f.key}>
                          <span style={{ fontFamily: f.value }}>{f.label}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Email apps use the first of these fonts they have.</p>
                </div>
                <div className="space-y-1.5">
                  <Label>Buttons</Label>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Button style">
                    {BRAND_BUTTON_STYLES.map((style) => (
                      <button
                        key={style}
                        type="button"
                        role="radio"
                        aria-checked={form.buttonStyle === style}
                        data-testid={`button-style-${style}`}
                        onClick={() => update((k) => ({ ...k, buttonStyle: style }))}
                        className={cn(
                          "flex flex-col items-center gap-1.5 rounded-md border px-3 py-2 text-xs",
                          form.buttonStyle === style ? "border-primary ring-1 ring-primary" : "border-input hover:bg-muted"
                        )}
                      >
                        <span
                          className="px-3 py-1 text-[11px] font-semibold"
                          style={{
                            backgroundColor: HEX_COLOR.test(form.colors.primary) ? form.colors.primary : "#051E3A",
                            color: "#FFFFFF",
                            borderRadius: BUTTON_RADIUS[style],
                          }}
                        >
                          Button
                        </span>
                        {BUTTON_LABELS[style]}
                      </button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Links and sign-off</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1">
                  <Label htmlFor="brand-website">Website</Label>
                  <Input
                    id="brand-website"
                    value={form.websiteUrl}
                    onChange={(e) => update((k) => ({ ...k, websiteUrl: e.target.value.trim() }))}
                    aria-invalid={!!errorOf("websiteUrl") || undefined}
                    data-testid="brand-website"
                  />
                  <FieldError text={errorOf("websiteUrl")} />
                </div>

                <div className="space-y-2">
                  <Label>Social links</Label>
                  {form.socials.length === 0 && (
                    <p className="text-sm text-muted-foreground">None yet. Add the networks FitMyJob is on.</p>
                  )}
                  {form.socials.map((s, i) => (
                    <div key={s.network} className="space-y-1" data-testid={`social-${s.network}`}>
                      <div className="flex items-center gap-2">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-slate-50">
                          {s.iconUrl ? (
                            <img src={s.iconUrl} alt="" className="h-8 w-8" data-testid={`social-icon-${s.network}`} />
                          ) : (
                            <span className="text-[10px] font-semibold text-muted-foreground">
                              {SOCIAL_LABELS[s.network].slice(0, 2)}
                            </span>
                          )}
                        </div>
                        <span className="w-20 shrink-0 text-sm">{SOCIAL_LABELS[s.network]}</span>
                        <Input
                          value={s.url}
                          onChange={(e) =>
                            update((k) => ({
                              ...k,
                              socials: k.socials.map((x, j) => (j === i ? { ...x, url: e.target.value.trim() } : x)),
                            }))
                          }
                          placeholder={`https://… (${SOCIAL_LABELS[s.network]} page)`}
                          aria-label={`${SOCIAL_LABELS[s.network]} link`}
                          aria-invalid={!!errorOf(`socials.${i}.url`) || undefined}
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9 shrink-0"
                          aria-label={`Remove ${SOCIAL_LABELS[s.network]}`}
                          onClick={() => update((k) => ({ ...k, socials: k.socials.filter((_, j) => j !== i) }))}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      <FieldError text={errorOf(`socials.${i}.url`)} />
                    </div>
                  ))}
                  <div className="flex flex-wrap items-center gap-2">
                    {free.length > 0 && (
                      <>
                        <Select value={newNetwork} onValueChange={(v) => setNewNetwork(v as BrandSocialNetwork)}>
                          <SelectTrigger className="w-44" aria-label="Network to add" data-testid="add-network">
                            <SelectValue placeholder="Add a network" />
                          </SelectTrigger>
                          <SelectContent>
                            {free.map((n) => (
                              <SelectItem key={n} value={n}>
                                {SOCIAL_LABELS[n]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!newNetwork}
                          data-testid="add-network-button"
                          onClick={() => {
                            if (!newNetwork) return;
                            update((k) => ({ ...k, socials: [...k.socials, { network: newNetwork, url: "", iconUrl: "" }] }));
                            setNewNetwork("");
                          }}
                        >
                          <Plus className="mr-1 h-4 w-4" /> Add
                        </Button>
                      </>
                    )}
                    {form.socials.length > 0 && (
                      <Button variant="outline" size="sm" onClick={makeIcons} disabled={!!iconProgress} data-testid="make-icons">
                        {iconProgress ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1 h-4 w-4" />}
                        {iconProgress ?? "Make icons"}
                      </Button>
                    )}
                  </div>
                  {form.socials.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      Make icons draws each network's icon in the primary colour and uploads it. Make them again after
                      changing that colour. Without an icon, the email shows a text link.
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="brand-sign-off">Sign-off</Label>
                  <Input
                    id="brand-sign-off"
                    value={form.signOff}
                    onChange={(e) => update((k) => ({ ...k, signOff: e.target.value }))}
                    placeholder="Team FitMyJob"
                    maxLength={SIGN_OFF_MAX + 20}
                  />
                  <FieldError text={errorOf("signOff")} />
                  <p className="text-xs text-muted-foreground">Shown under "Best wishes," at the end of new emails.</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <aside className="min-w-0 space-y-2 lg:sticky lg:top-20" aria-label="Sample email" data-testid="brand-sample">
            <p className="text-sm font-medium">Sample: the Welcome starter</p>
            <div className="max-h-[calc(100vh-10rem)] overflow-y-auto rounded-md border bg-slate-100 p-2">
              <EmailFrame html={sampleHtml} width={600} fit title="Brand kit sample" />
            </div>
          </aside>
        </div>
      )}

      <LeaveGuardDialog open={guard.blocked} onStay={guard.cancel} onLeave={guard.proceed} what="the changes to the brand kit" />
    </div>
  );
}

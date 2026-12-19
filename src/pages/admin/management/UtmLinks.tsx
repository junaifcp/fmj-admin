// Management → UTM links (owner 2026-12-19): one tagged candidate-app link per
// platform for an organic video post, and how to read them in GA4.
// Frontend only: nothing is saved. Rules in components/admin/utmLinks/utmLinkRules.ts.
import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import { Copy, ExternalLink } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  UTM_PLATFORMS,
  UTM_PRODUCTS,
  buildUtmUrl,
  contentTag,
  localDateIso,
} from "@/components/admin/utmLinks/utmLinkRules";

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error(`Couldn't copy the ${what.toLowerCase()}`);
  }
}

const GA4_STEPS: { id: string; title: string; steps: React.ReactNode[] }[] = [
  {
    id: "setup",
    title: "One-time setup: count sign-ups",
    steps: [
      <>In GA4 open <b>Admin → Data display → Events</b>.</>,
      <>Turn on <b>Mark as key event</b> for <code>sign_up</code> and <code>resume_created</code>.</>,
      <>An event shows in that list only after it has happened once.</>,
    ],
  },
  {
    id: "realtime",
    title: "Check that a new link works",
    steps: [
      <>Open the link on your phone. Only the live site (app.fitmyjob.com) sends data, and your visit counts as one.</>,
      <>In GA4 open <b>Reports → Realtime overview</b>.</>,
      <>On the card <b>Users by First user source</b>, switch the dropdown to <b>First user campaign</b>. Your campaign (for example <code>cv_builder</code>) shows within a minute or two.</>,
    ],
  },
  {
    id: "per-video",
    title: "Visits and sign-ups for each video",
    steps: [
      <>Open <b>Reports → Acquisition → Traffic acquisition</b> and pick the date range.</>,
      <>Click the first column's heading and choose <b>Session campaign</b> (cv_builder, cover_letter…).</>,
      <>Click <b>+</b> next to it and choose <b>Session manual ad content</b>: that is the video tag, for example <code>20261219_ats_tips</code>.</>,
      <>Add a filter: <b>Session medium</b> exactly matches <code>social</code>.</>,
      <><b>Sessions</b> = visits. Under <b>Key events</b>, pick <code>sign_up</code> to see sign-ups.</>,
      <>For <b>Resume landing page</b> links, pick <code>resume_created</code> instead: sign-in on that page doesn't send <code>sign_up</code>.</>,
    ],
  },
  {
    id: "explore",
    title: "Saved report for the team",
    steps: [
      <>Open <b>Explore → Free form</b>.</>,
      <>Dimensions: <b>Session campaign</b>, <b>Session source</b>, <b>Session manual ad content</b>. Metrics: <b>Sessions</b>, <b>Total users</b>, <b>Key events</b>.</>,
      <>Rows: Session manual ad content. Columns: Session source. Values: Sessions and Key events.</>,
      <>Filter: Session medium exactly matches <code>social</code>. Name it "Video links"; it stays under Explore.</>,
    ],
  },
  {
    id: "limits",
    title: "Good to know",
    steps: [
      <>Standard reports can take 24–48 hours to fill in; Realtime is immediate.</>,
      <>Visitors with ad blockers don't show in GA4, so GA4 numbers run a little low.</>,
      <>Taps on the link itself are in Instagram, YouTube and Facebook insights.</>,
      <>Every new candidate's first campaign and video tag are also saved on their account.</>,
    ],
  },
];

const UtmLinks: React.FC = () => {
  const [productId, setProductId] = useState(UTM_PRODUCTS[0].id);
  const [postDate, setPostDate] = useState(() => localDateIso(new Date()));
  const [topic, setTopic] = useState("");

  const product = UTM_PRODUCTS.find((p) => p.id === productId) ?? UTM_PRODUCTS[0];
  const content = contentTag(postDate, topic);

  const links = useMemo(
    () =>
      UTM_PLATFORMS.map((platform) => ({
        platform,
        url: buildUtmUrl(product, platform, content),
      })),
    [product, content]
  );

  const ready = content !== "";
  const allText = links.map((l) => `${l.platform.label}: ${l.url}`).join("\n");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-sans font-extrabold tracking-tight">UTM links</h1>
        <p className="text-muted-foreground mt-1">
          Tagged links for video posts, so GA4 shows which post brought each visit and sign-up.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Video details</CardTitle>
          <CardDescription>
            For organic posts. Meta ads keep utm_medium=paid in Ads Manager.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="utm-product">Link opens</Label>
              <Select value={productId} onValueChange={setProductId}>
                <SelectTrigger id="utm-product">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {UTM_PRODUCTS.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="utm-date">Post date</Label>
              <Input
                id="utm-date"
                type="date"
                value={postDate}
                onChange={(e) => setPostDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="utm-topic">Video topic</Label>
              <Input
                id="utm-topic"
                placeholder="ATS tips"
                value={topic}
                maxLength={80}
                onChange={(e) => setTopic(e.target.value)}
              />
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            {ready ? (
              <>
                Video tag: <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">{content}</code>
                {" · "}campaign <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">{product.campaign}</code>
              </>
            ) : (
              "Type the video topic in English letters or numbers to make the links."
            )}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div className="space-y-1.5">
            <CardTitle>Links</CardTitle>
            <CardDescription>
              One link per platform: paste it in the post, bio, story link sticker or video description.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={!ready}
            onClick={() => copy(allText, "All links")}
          >
            <Copy className="mr-1.5 h-4 w-4" />
            Copy all
          </Button>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {links.map(({ platform, url }) => (
              <li
                key={platform.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4"
              >
                <span className="w-24 shrink-0 font-medium">{platform.label}</span>
                <code
                  className={`min-w-0 flex-1 break-all rounded bg-muted px-2 py-1.5 text-xs ${
                    ready ? "" : "text-muted-foreground"
                  }`}
                >
                  {url}
                </code>
                <Button
                  size="sm"
                  disabled={!ready}
                  onClick={() => copy(url, `${platform.label} link`)}
                  className="self-start sm:self-auto"
                >
                  <Copy className="mr-1.5 h-4 w-4" />
                  Copy
                </Button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div className="space-y-1.5">
            <CardTitle>Track in GA4</CardTitle>
            <CardDescription>Where these links show up in Google Analytics.</CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <a href="https://analytics.google.com/" target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-1.5 h-4 w-4" />
              Open GA4
            </a>
          </Button>
        </CardHeader>
        <CardContent>
          <Accordion type="multiple" defaultValue={["per-video"]}>
            {GA4_STEPS.map((section) => (
              <AccordionItem key={section.id} value={section.id}>
                <AccordionTrigger>{section.title}</AccordionTrigger>
                <AccordionContent>
                  <ol className="list-decimal space-y-1.5 pl-5 text-sm">
                    {section.steps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </CardContent>
      </Card>
    </div>
  );
};

export default UtmLinks;

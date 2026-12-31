// src/pages/admin/candidates/WebsiteLeadsTab.tsx
// Leads from the fitmyskill.com landing pages, newest first (CTO-435).
import React, { useEffect, useState } from "react";
import { format } from "date-fns";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { websiteLeadsApi } from "@/api/websiteLeads";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { WebsiteLead, WebsiteLeadsResponse } from "@/types/websiteLeads";

const ALL_SOURCES = "all";
const PAGE_SIZE = "25";
const COLUMNS = 6;

const formatDate = (iso: string) => format(new Date(iso), "d MMM yyyy, h:mm a");

const utmText = (l: WebsiteLead) =>
  [l.utmSource, l.utmMedium, l.utmCampaign, l.utmContent, l.utmTerm]
    .filter(Boolean)
    .join(" / ");

export const WebsiteLeadsTab: React.FC = () => {
  const [source, setSource] = useState(ALL_SOURCES);
  const [searchText, setSearchText] = useState("");
  const search = useDebouncedValue(searchText.trim(), 400);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<WebsiteLeadsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const params: Record<string, string> = { page: String(page), limit: PAGE_SIZE };
    if (source !== ALL_SOURCES) params.source = source;
    if (search) params.search = search;
    setLoading(true);
    setError(null);
    websiteLeadsApi
      .list(params, controller.signal)
      .then((r) => {
        if (!controller.signal.aborted) setResult(r);
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [source, search, page, attempt]);

  const sources = result?.sources ?? [];
  const sourceLabel = (value: string | null) =>
    sources.find((s) => s.value === value)?.label ?? value ?? "—";
  const pagination = result?.pagination;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Website leads</h1>
        <p className="text-sm text-muted-foreground">
          People who filled a form on a fitmyskill.com landing page.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-8"
            aria-label="Search by email or WhatsApp number"
            placeholder="Email or WhatsApp number"
            value={searchText}
            maxLength={120}
            onChange={(e) => {
              setSearchText(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <Select
          value={source}
          onValueChange={(value) => {
            setSource(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-44" aria-label="Source">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_SOURCES}>All sources</SelectItem>
            {sources.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {pagination && !error && (
          <span className="text-sm text-muted-foreground">
            {pagination.total} {pagination.total === 1 ? "lead" : "leads"}
          </span>
        )}
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-4 rounded-md border border-destructive/50 p-3 text-sm text-destructive"
        >
          {error}
          <Button variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Submitted</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>WhatsApp</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>UTM</TableHead>
                  <TableHead>Template email</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading &&
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={COLUMNS}>
                        <Skeleton className="h-6 w-full" />
                      </TableCell>
                    </TableRow>
                  ))}
                {!loading && result?.data.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={COLUMNS}
                      className="py-8 text-center text-muted-foreground"
                    >
                      No website leads found.
                    </TableCell>
                  </TableRow>
                )}
                {!loading &&
                  result?.data.map((lead) => (
                    <TableRow key={lead.id}>
                      <TableCell className="whitespace-nowrap">
                        {formatDate(lead.createdAt)}
                      </TableCell>
                      <TableCell className="font-medium">{lead.email}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        <a
                          className="hover:underline"
                          href={`https://wa.me/${lead.whatsapp.replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {lead.whatsapp}
                        </a>
                      </TableCell>
                      <TableCell>{sourceLabel(lead.source)}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {utmText(lead) || "—"}
                      </TableCell>
                      <TableCell>
                        {lead.templateSentAt ? (
                          <Badge
                            variant="secondary"
                            title={formatDate(lead.templateSentAt)}
                          >
                            Sent
                          </Badge>
                        ) : (
                          <Badge variant="outline">Not sent</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {pagination && !error && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label="Previous page"
              disabled={loading || page <= 1}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Next page"
              disabled={loading || page >= pagination.totalPages}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

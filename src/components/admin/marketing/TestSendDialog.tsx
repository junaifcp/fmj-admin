// Send test (docs/email-marketing-ses locked 38): up to 5 addresses, prefilled with the
// admin's own. Each address gets its own result; a suppressed address is never mailed.
import React, { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, Loader2, Send, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import type { TestSendRequest, TestSendResult } from "@/types/marketing";
import { MarketingErrorNotice } from "./MarketingErrorNotice";
import { describeMarketingError, parseAddresses } from "./marketingText";

export const MAX_TEST_ADDRESSES = 5;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function TestSendDialog({
  open,
  onOpenChange,
  defaultTo,
  buildRequest,
  blockedReason,
  mergeTagNote,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTo: string[];
  /** The request for these addresses: a draft document or a saved template. */
  buildRequest: (to: string[]) => TestSendRequest;
  /** Why a test can't be sent yet (e.g. no subject); shown instead of sending. */
  blockedReason?: string | null;
  /** Whose values the merge tags show, when not the admin's own (2.6: a list recipient's). */
  mergeTagNote?: string | null;
}) {
  const [text, setText] = useState("");
  const send = useMutation({
    mutationFn: (to: string[]) => marketingAdminApi.testSend(buildRequest(to)),
    onSuccess: (results) => {
      const sent = results.filter((r) => r.ok).length;
      if (sent === results.length) toast.success(sent === 1 ? "Test email sent" : `Test email sent to ${sent} addresses`);
      else if (sent > 0) toast.warning(`Sent to ${sent} of ${results.length} addresses`);
      else toast.error("The test email wasn't sent");
    },
    onError: (err) => toast.error(describeMarketingError(marketingErrorOf(err))),
  });
  const { reset } = send;

  useEffect(() => {
    if (open) {
      setText(defaultTo.filter(Boolean).join(", "));
      reset();
    }
    // Prefill once per opening, not on every render of the page behind.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const addresses = parseAddresses(text);
  const invalid = addresses.filter((a) => !EMAIL.test(a));
  const tooMany = addresses.length > MAX_TEST_ADDRESSES;
  const problem = blockedReason
    ? blockedReason
    : addresses.length === 0
      ? "Add at least one address."
      : invalid.length
        ? `Not an email address: ${invalid.join(", ")}`
        : tooMany
          ? `Send to at most ${MAX_TEST_ADDRESSES} addresses.`
          : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Send a test email</DialogTitle>
          <DialogDescription>
            {mergeTagNote
              ? `The subject starts with [TEST]. ${mergeTagNote} Test sends count toward today's limit.`
              : "The subject starts with [TEST] and the merge tags show your own name. Test sends count toward today's limit."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="test-send-to">To (up to {MAX_TEST_ADDRESSES} addresses)</Label>
          <Textarea
            id="test-send-to"
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="you@fitmyjob.com, colleague@gmail.com"
          />
          <p className={`text-xs ${problem && addresses.length ? "text-destructive" : "text-muted-foreground"}`}>
            {problem ?? `${addresses.length} of ${MAX_TEST_ADDRESSES}. Separate addresses with commas or new lines.`}
          </p>
        </div>
        {send.isError && <MarketingErrorNotice error={marketingErrorOf(send.error)} />}
        {send.data && <TestSendResults results={send.data} />}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button onClick={() => send.mutate(addresses)} disabled={!!problem || send.isPending}>
            {send.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
            Send test
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function TestSendResults({ results }: { results: TestSendResult[] }) {
  return (
    <ul className="space-y-1.5 rounded-md border p-3 text-sm" data-testid="test-send-results">
      {results.map((r) => (
        <li key={r.to} className="flex items-start gap-2">
          {r.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-label="Sent" />
          ) : (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-label="Not sent" />
          )}
          <span className="min-w-0">
            <span className="font-medium">{r.to}</span>
            <span className="text-muted-foreground"> — {r.ok ? "sent" : r.error || "not sent"}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

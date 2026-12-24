// Shows a refused marketing API call inline, with what the admin must fix
// (docs/email-marketing-ses api-contract "Admin error codes").
import React from "react";
import { Link } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { MarketingApiError } from "@/types/marketing";
import { describeMarketingError } from "./marketingText";
import { MARKETING_PATHS } from "./paths";

interface Issue {
  path?: string;
  message?: string;
}

/** A name from details.tags as written in the email: a bare name, or the whole {{…}}. */
const asTag = (t: unknown) => (String(t).startsWith("{{") ? String(t) : `{{${String(t)}}}`);

/** The list under the title: design issues, bad tags or field errors. */
function detailLines(error: MarketingApiError): string[] {
  const d = error.details;
  if (error.code === "UNKNOWN_MERGE_TAG" && Array.isArray(d?.tags)) {
    return [
      `Not allowed: ${d.tags.map(asTag).join(", ")}`,
      "Built in: {{firstName}}, {{lastName}}, {{fullName}}, {{email}} and {{unsubscribeUrl}}, with an optional fallback like {{firstName|there}}.",
      "A custom variable is a letter followed by letters or digits, such as {{companyName|our team}}. It can't be a built-in name in another case, a name like mail or surname, or another spelling of one already used.",
    ];
  }
  if (error.code === "TOO_MANY_VARIABLES" && Array.isArray(d?.variables)) {
    return [
      `This email uses ${d.variables.length}: ${d.variables.join(", ")}.`,
      "Remove some, or use one name in several places.",
    ];
  }
  const issues: Issue[] = Array.isArray(d?.issues) ? d.issues : Array.isArray(d) ? d : [];
  return issues
    .map((i) => (i?.path ? `${i.path}: ${i.message ?? ""}` : i?.message ?? ""))
    .filter(Boolean)
    .slice(0, 12);
}

export function MarketingErrorNotice({
  error,
  className,
}: {
  error: MarketingApiError | null | undefined;
  className?: string;
}) {
  if (!error) return null;
  const lines = detailLines(error);
  const title = describeMarketingError(error);
  return (
    <Alert variant="destructive" className={className} role="alert" data-error-code={error.code}>
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>{title}</AlertTitle>
      {(lines.length > 0 || (title !== error.message && error.code !== "MARKETING_NOT_CONFIGURED")) && (
        <AlertDescription>
          {lines.length > 0 ? (
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
              {lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm">{error.message}</p>
          )}
        </AlertDescription>
      )}
      {error.code === "MARKETING_NOT_CONFIGURED" && (
        <AlertDescription>
          <Link to={MARKETING_PATHS.overview} className="text-sm font-medium underline underline-offset-2">
            Open the Overview
          </Link>
        </AlertDescription>
      )}
    </Alert>
  );
}

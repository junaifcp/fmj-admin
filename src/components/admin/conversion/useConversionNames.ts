// src/components/admin/conversion/useConversionNames.ts
// Admin Matching & conversion 3.2: names for the chips and pickers. Title labels come from
// the title options seen so far; recruiter names from the picker's list, or, for a
// bookmarked ?recruiterId=, from one recruiter detail read.
import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { recruiterAdminApi } from "@/api/recruiterAdmin";
import { personName } from "@/components/admin/recruiters/recruiterFormat";
import type { TitleOption } from "@/types/conversion";
import { conversionKeys } from "./conversionKeys";

type Names = Record<string, string>;

/** Merge new names; the same object back when nothing changed, so React skips a render. */
const merge = (prev: Names, rows: { id: string; name: string }[]): Names => {
  let next: Names | null = null;
  for (const r of rows) {
    if (prev[r.id] === r.name) continue;
    next ??= { ...prev };
    next[r.id] = r.name;
  }
  return next ?? prev;
};

export function useConversionNames(recruiterId: string | null) {
  const [titles, setTitles] = useState<Names>({});
  const [recruiters, setRecruiters] = useState<Names>({});

  const rememberTitles = useCallback(
    (options: TitleOption[]) => setTitles((prev) => merge(prev, options.map((o) => ({ id: o.key, name: o.label })))),
    [],
  );
  const rememberRecruiters = useCallback(
    (rows: { id: string; name: string }[]) => setRecruiters((prev) => merge(prev, rows)),
    [],
  );

  const unknown = recruiterId && !recruiters[recruiterId] ? recruiterId : null;
  const detail = useQuery({
    queryKey: conversionKeys.recruiterName(unknown ?? ""),
    queryFn: ({ signal }) => recruiterAdminApi.getDetail(unknown as string, { signal }),
    enabled: !!unknown,
    staleTime: Infinity,
    retry: false,
  });
  useEffect(() => {
    if (unknown && detail.data) rememberRecruiters([{ id: unknown, name: personName(detail.data.user) }]);
  }, [unknown, detail.data, rememberRecruiters]);

  const titleLabel = useCallback((key: string) => titles[key], [titles]);
  const recruiterName = useCallback((id: string) => recruiters[id], [recruiters]);
  return { titleLabel, recruiterName, rememberTitles, rememberRecruiters };
}

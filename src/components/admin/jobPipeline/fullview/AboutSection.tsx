// Admin job pipeline 3.3: ported from employer-frontend/src/components/fullview/AboutSection.tsx; only imports changed.
// Candidate full view 10.2: About (the resume summary or bio), clamped to 3 lines
// with More / Less when it's long. Languages follow, when given.
import { useState } from "react";
import { MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { aboutNeedsMore } from "./labels";
import { SectionTitle } from "./parts";

export function AboutSection({
  about,
  languages,
}: {
  about: string | null;
  languages: string[];
}) {
  const [more, setMore] = useState(false);
  const text = (about ?? "").trim();
  if (!text && !languages.length) return null;
  const long = aboutNeedsMore(text);
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle icon={MessageSquare}>About</SectionTitle>
      {text && (
        <>
          <p
            className={cn(
              "whitespace-pre-line text-[15px] leading-[22px]",
              long && !more && "line-clamp-3",
            )}
          >
            {text}
          </p>
          {long && (
            <button
              type="button"
              aria-expanded={more}
              onClick={() => setMore((m) => !m)}
              className="-mt-1 flex min-h-11 items-center self-start text-[15px] font-semibold text-foreground underline underline-offset-[3px]"
            >
              {more ? "Less" : "More"}
            </button>
          )}
        </>
      )}
      {languages.length > 0 && (
        <p className="text-sm leading-5 text-muted-foreground">
          <span className="font-semibold text-foreground">Languages: </span>
          {languages.join(", ")}
        </p>
      )}
    </section>
  );
}

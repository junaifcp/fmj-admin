// Employer lead conversion 4.2 / 4.3: a link that opens a small search in a popover (the
// job title search and the place search of the lead edit form and of City names).
import React from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { PickOption } from "./leadSearch";

/** A link that opens a small search; a picked row closes it. */
const SearchPick: React.FC<{
  label: string;
  placeholder: string;
  disabled?: boolean;
  search: (q: string, signal: AbortSignal) => Promise<PickOption[]>;
  onPick: (o: PickOption) => void;
}> = ({ label, placeholder, disabled, search, onPick }) => {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [rows, setRows] = React.useState<PickOption[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const typed = q.trim();

  React.useEffect(() => {
    if (!open || typed.length < 2) {
      setRows([]);
      setLoading(false);
      setFailed(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const t = setTimeout(() => {
      search(typed, ctrl.signal)
        .then((r) => {
          setRows(r);
          setFailed(false);
        })
        .catch(() => {
          if (ctrl.signal.aborted) return;
          setRows([]);
          setFailed(true);
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setLoading(false);
        });
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
    // `search` is stable for the life of the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, typed]);

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setQ("");
      }}
    >
      <PopoverTrigger asChild>
        <button type="button" disabled={disabled} className="font-medium text-primary underline underline-offset-2 disabled:opacity-50">
          {label}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 space-y-2">
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="pl-10" aria-label={label} />
        </div>
        <ul className="max-h-56 divide-y overflow-y-auto rounded border">
          {typed.length < 2 && <li className="p-3 text-sm text-muted-foreground">Type at least 2 letters.</li>}
          {typed.length >= 2 && loading && rows.length === 0 && <li className="p-3 text-sm text-muted-foreground">Searching…</li>}
          {typed.length >= 2 && !loading && failed && <li className="p-3 text-sm text-red-700">The search did not work. Try again.</li>}
          {typed.length >= 2 && !loading && !failed && rows.length === 0 && (
            <li className="p-3 text-sm text-muted-foreground">Nothing found.</li>
          )}
          {rows.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className="w-full p-3 text-left text-sm hover:bg-muted"
                onClick={() => {
                  onPick(r);
                  setOpen(false);
                  setQ("");
                }}
              >
                <div className="font-medium">{r.label}</div>
                {r.sub && <div className="text-xs text-muted-foreground">{r.sub}</div>}
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
};

export default SearchPick;

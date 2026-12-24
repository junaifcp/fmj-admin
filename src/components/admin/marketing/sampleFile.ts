// The upload file for a template (docs/email-marketing-ses 2.6, locked 47): the sample to
// fill in, and an Excel file turned into the CSV the server reads. No UI code.
//
// The sample holds the header row only, so no example address can ever be mailed. The
// server decides everything else (which columns match, which rows are valid): the
// browser only converts .xlsx to CSV.
//
// `xlsx` 0.18.5 has published advisories for crafted files. It only reads the admin's own
// file in the admin's own browser, which is acceptable here (phase 2.6 "Behaviour").
import * as XLSX from "xlsx";
import type { TemplateColumn } from "@/types/marketing";

/** The most an upload may be, before and after an .xlsx is converted (the server's limit). */
export const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
export const UPLOAD_ACCEPT =
  ".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const NOT_A_SHEET = "Save it as .xlsx or CSV.";

/** What the sample needs: the template's name and its upload columns. */
export interface SampleTemplate {
  name: string;
  columns: TemplateColumn[];
}

/** "Kochi Job Fair — invite!" → "kochi-job-fair-invite". */
export function slugifyName(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60)
      .replace(/-+$/, "") || "template"
  );
}

export const sampleFileName = (templateName: string, ext: "xlsx" | "csv") =>
  `${slugifyName(templateName)}-recipients.${ext}`;

/** What goes in a column, for the "How to fill" sheet. */
function whatToPut(name: string): string {
  if (name === "email") return "The address to send to. Required on every row.";
  if (name === "firstName") return "The person's first name.";
  if (name === "lastName") return "The person's last name.";
  return `What {{${name}}} shows in this person's email.`;
}

/** What an empty cell (or a missing column) does: `uses "our team"`, `left blank`… */
export function emptyCellText(column: TemplateColumn): string {
  if (column.name === "email") return "the row isn't sent";
  if (column.mixed) return "uses the fallback written in each place";
  return column.fallback ? `uses "${column.fallback}"` : "left blank";
}

const NOTES = [
  "Keep the first row as it is: it holds the column names. Put one person on each row below it.",
  "Column names match without regard to case, spaces, _ or - (Company Name is companyName). Other columns are ignored.",
  "At most 50,000 rows and 5 MB. Repeated, invalid and role addresses (noreply@, postmaster@…) are left out.",
  "Upload this file as .xlsx, or save it as CSV UTF-8. Old .xls files can't be read.",
];

function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/** Sheet "Recipients" with the header row only, and "How to fill" with one row per column. */
export function downloadSampleXlsx(template: SampleTemplate): void {
  const names = template.columns.map((c) => c.name);
  const book = XLSX.utils.book_new();
  const recipients = XLSX.utils.aoa_to_sheet([names]);
  recipients["!cols"] = names.map((n) => ({ wch: Math.max(16, n.length + 4) }));
  XLSX.utils.book_append_sheet(book, recipients, "Recipients");
  const how = XLSX.utils.aoa_to_sheet([
    ["Column", "What to put in it", "If the cell is empty"],
    ...template.columns.map((c) => [c.name, whatToPut(c.name), emptyCellText(c)]),
    [],
    ...NOTES.map((n) => [n]),
  ]);
  how["!cols"] = [{ wch: 18 }, { wch: 48 }, { wch: 42 }];
  XLSX.utils.book_append_sheet(book, how, "How to fill");
  const bytes = XLSX.write(book, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  saveBlob(new Blob([bytes], { type: XLSX_TYPE }), sampleFileName(template.name, "xlsx"));
}

/** The header row with a UTF-8 BOM (so Excel reads it as UTF-8) and a CRLF line end. */
export function downloadSampleCsv(template: SampleTemplate): void {
  const header = template.columns.map((c) => c.name).join(",");
  saveBlob(new Blob([`\uFEFF${header}\r\n`], { type: "text/csv;charset=utf-8" }), sampleFileName(template.name, "csv"));
}

/** A file the browser can't turn into the CSV the server reads. */
export class SpreadsheetError extends Error {}

const extensionOf = (name: string) => /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? "";

/**
 * The CSV the server reads: a .csv passes through; an .xlsx becomes a CSV of its first
 * sheet, as the cells display (dates and numbers as formatted), without blank rows. An
 * .xls or anything else throws a SpreadsheetError.
 */
export async function spreadsheetToCsvFile(file: File): Promise<File> {
  const ext = extensionOf(file.name);
  if (ext === "csv") return file;
  if (ext === "xls") throw new SpreadsheetError(`${file.name} is an old Excel file (.xls). ${NOT_A_SHEET}`);
  if (ext !== "xlsx") throw new SpreadsheetError(`${file.name} isn't an Excel or CSV file. ${NOT_A_SHEET}`);
  let book: XLSX.WorkBook;
  try {
    book = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: "array" });
  } catch {
    throw new SpreadsheetError(`${file.name} couldn't be opened as an Excel file. ${NOT_A_SHEET}`);
  }
  const first = book.SheetNames[0];
  if (!first || !book.Sheets[first]) throw new SpreadsheetError(`${file.name} has no sheet. ${NOT_A_SHEET}`);
  const csv = XLSX.utils.sheet_to_csv(book.Sheets[first], { blankrows: false });
  return new File([csv], `${file.name.replace(/\.xlsx$/i, "")}.csv`, { type: "text/csv" });
}

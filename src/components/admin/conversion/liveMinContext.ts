// src/components/admin/conversion/liveMinContext.ts
// Admin Matching & conversion 3.3: the slider's live value for the jobs table. Only the
// Matching cells read it, so a drag re-renders those cells and not the memoised rows
// (phase 3.3 step 8).
import { createContext } from "react";
import { CONVERSION_DEFAULTS } from "./conversionUrl";

export const LiveMinContext = createContext<number>(CONVERSION_DEFAULTS.min);

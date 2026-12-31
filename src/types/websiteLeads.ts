// src/types/websiteLeads.ts
// Leads from the fitmyskill.com landing pages (CTO-435).
import type { LeadPagination, ValueLabel } from "./fitmyskillLeads";

export interface WebsiteLead {
  id: string;
  email: string;
  whatsapp: string;
  source: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  /** When the promised file was emailed. Null means it was not sent. */
  templateSentAt: string | null;
  createdAt: string;
}

export interface WebsiteLeadsResponse {
  data: WebsiteLead[];
  pagination: LeadPagination;
  sources: ValueLabel[];
}

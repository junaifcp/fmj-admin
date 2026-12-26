// Where the email-marketing pages live (docs/email-marketing-ses 2.x).
export const MARKETING_PATHS = {
  overview: "/admin/marketing",
  templates: "/admin/marketing/templates",
  brandKit: "/admin/marketing/brand",
  campaigns: "/admin/marketing/campaigns",
  contactLists: "/admin/marketing/contact-lists",
  suppression: "/admin/marketing/suppression",
} as const;

export const templateEditPath = (id: string) => `${MARKETING_PATHS.templates}/${id}/edit`;
export const campaignEditPath = (id: string) => `${MARKETING_PATHS.campaigns}/${id}/edit`;
export const campaignReportPath = (id: string) => `${MARKETING_PATHS.campaigns}/${id}`;
export const contactListPath = (id: string) => `${MARKETING_PATHS.contactLists}/${id}`;

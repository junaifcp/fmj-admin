// src/components/admin/jobPipeline/inviteFlags.ts
// Admin job pipeline 6.1: bulk WhatsApp invites (checkboxes, select all, Best to invite
// "Invite these N") are off until Tecron's broadcast takes per-recipient variables. Turn
// back on with VITE_ADMIN_BULK_INVITE=true (and ADMIN_WA_BULK_INVITE_ENABLED=true on the
// API). Kept out of inviteRules.ts so that file still runs under plain `node --test`.
export const BULK_INVITES = import.meta.env.VITE_ADMIN_BULK_INVITE === "true";

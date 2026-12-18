// Institute module 4.1: shapes of /api/admin/institutes
// (docs/institute-module/api-contract.md "Admin (4.1)").

export type InstituteStatusFilter = "all" | "active" | "suspended";

export interface AdminInstituteRow {
  id: string;
  /** "" until the institute fills its details. */
  name: string;
  typeLabel: string | null;
  city: string | null;
  ownerEmail: string;
  /** The owner account is soft-deleted: no Suspend or Reactivate. */
  ownerDeleted: boolean;
  onboarded: boolean;
  isActive: boolean;
  /** Active memberships. */
  students: number;
  links: { active: number; total: number };
  createdAt: string;
  suspendedAt: string | null;
}

export interface InstitutePageMeta {
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}

export interface AdminInstituteList {
  rows: AdminInstituteRow[];
  meta: InstitutePageMeta;
}

export interface InstituteListParams {
  q?: string;
  status?: Exclude<InstituteStatusFilter, "all">;
  page?: number;
}

export interface AdminInstituteInvite {
  id: string;
  code: string;
  label: string;
  active: boolean;
  joinUrl: string;
  joinCount: number;
  lastJoinedAt: string | null;
  createdAt: string;
}

export interface AdminInstituteDetail {
  institute: {
    id: string;
    name: string;
    type: string | null;
    typeLabel: string | null;
    city: { locationId: string; label: string } | null;
    contactName: string;
    dialCode: "+91" | "";
    phone: string;
    website: string | null;
    onboardedAt: string | null;
    createdAt: string;
    ownerEmail: string;
    ownerDeleted: boolean;
    isActive: boolean;
    suspended: { at: string; by: string | null; reason: string } | null;
  };
  counts: { students: number; left: number; removed: number };
  invites: AdminInstituteInvite[];
}

// Employer user management 7.1 (docs/employer-user-management): how a team member of an
// employer's company reads in the admin. A member is an employer account with no company of
// its own, so without these lines the pages show "No company". Pure: no React, no API.
// Tests: node --test src/components/admin/employers/teamLabels.test.ts
import type { EmployerTeam, EmployerTeamMember } from "@/types/employerAdmin";

export const TEAM_BADGE = "Team member";

const ROLE_LABELS: Record<string, string> = { admin: "Admin", agent: "Agent" };

/** "Admin" / "Agent". A role this build doesn't know shows as sent, never blank. */
export const teamRoleLabel = (role?: string | null): string => {
  const key = (role ?? "").trim();
  return ROLE_LABELS[key.toLowerCase()] ?? (key || "Member");
};

const STATUS_LABELS: Record<string, string> = { active: "Active", invited: "Invited" };

/** "Invited" until the person first signs in with that email. */
export const teamStatusLabel = (status?: string | null): string =>
  STATUS_LABELS[(status ?? "").toLowerCase()] ?? "Invited";

const clean = (s?: string | null) => (typeof s === "string" ? s.trim() : "");

/** All Employers: "{role} · {company}"; the role alone when the company has no name. */
export const teamRowLine = (team: Pick<EmployerTeam, "role" | "companyName">): string =>
  [teamRoleLabel(team.role), clean(team.companyName)].filter(Boolean).join(" · ");

/** Employer detail (member): "Team member of {company}". */
export const teamOfLine = (team: Pick<EmployerTeam, "companyName">): string =>
  `Team member of ${clean(team.companyName) || "a company"}`;

/** The Owner's name in "(owner {name})"; "the owner" when the Owner has no name yet. */
export const teamOwnerName = (team: Pick<EmployerTeam, "ownerName">): string =>
  clean(team.ownerName) || "the owner";

/** A team row's first line: the name, or the email for an invite sent with no name. */
export const teamMemberName = (m: Pick<EmployerTeamMember, "name" | "email">): string =>
  clean(m.name) || clean(m.email) || "—";

/** "Team (3)" with the invites still open, e.g. "Team (3) · 1 invited". */
export const teamSectionTitle = (members: Pick<EmployerTeamMember, "status">[]): string => {
  const invited = members.filter((m) => m.status !== "active").length;
  return `Team (${members.length})${invited ? ` · ${invited} invited` : ""}`;
};

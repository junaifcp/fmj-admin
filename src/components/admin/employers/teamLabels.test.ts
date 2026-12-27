// Employer user management 7.1: team member labels in the admin.
// Run: node --test src/components/admin/employers/teamLabels.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import {
  TEAM_BADGE,
  teamMemberName,
  teamOfLine,
  teamOwnerName,
  teamRoleLabel,
  teamRowLine,
  teamSectionTitle,
  teamStatusLabel,
} from "./teamLabels.ts";

test("role: Admin and Agent; an unknown role shows as sent", () => {
  assert.equal(TEAM_BADGE, "Team member");
  assert.equal(teamRoleLabel("admin"), "Admin");
  assert.equal(teamRoleLabel("agent"), "Agent");
  assert.equal(teamRoleLabel("Agent"), "Agent");
  assert.equal(teamRoleLabel("viewer"), "viewer");
  assert.equal(teamRoleLabel(""), "Member");
  assert.equal(teamRoleLabel(null), "Member");
  assert.equal(teamRoleLabel(undefined), "Member");
});

test("status: Active once linked, Invited otherwise", () => {
  assert.equal(teamStatusLabel("active"), "Active");
  assert.equal(teamStatusLabel("invited"), "Invited");
  assert.equal(teamStatusLabel(undefined), "Invited");
});

test("list row: role · company", () => {
  assert.equal(teamRowLine({ role: "admin", companyName: "Sea View Resort" }), "Admin · Sea View Resort");
  assert.equal(teamRowLine({ role: "agent", companyName: "  Sea View Resort " }), "Agent · Sea View Resort");
  // A company with no name: the role alone, no dangling dot.
  assert.equal(teamRowLine({ role: "agent", companyName: "" }), "Agent");
});

test("detail line: team member of the company, and the owner's name", () => {
  assert.equal(teamOfLine({ companyName: "Sea View Resort" }), "Team member of Sea View Resort");
  assert.equal(teamOfLine({ companyName: "" }), "Team member of a company");
  assert.equal(teamOwnerName({ ownerName: "Anil Kumar" }), "Anil Kumar");
  assert.equal(teamOwnerName({ ownerName: "  " }), "the owner");
});

test("team section: name falls back to the email; title counts open invites", () => {
  assert.equal(teamMemberName({ name: "Meera Nair", email: "m@x.test" }), "Meera Nair");
  assert.equal(teamMemberName({ name: "", email: "m@x.test" }), "m@x.test");
  assert.equal(teamMemberName({ name: "", email: "" }), "—");
  assert.equal(teamSectionTitle([{ status: "active" }, { status: "active" }]), "Team (2)");
  assert.equal(
    teamSectionTitle([{ status: "active" }, { status: "invited" }, { status: "invited" }]),
    "Team (3) · 2 invited",
  );
  assert.equal(teamSectionTitle([]), "Team (0)");
});

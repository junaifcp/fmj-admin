// src/api/verificationReview.ts
// Candidate verification approval: list, approve, reject, move to pending, and the admin file stream.
import { createApiClient } from "./apiClient";
import { API_BASE_ADMIN } from "./admin";
import { getAuthToken, clearTokenCache } from "@/utils/auth";
import type {
  VerificationReviewFilter,
  VerificationReviewList,
  VerificationReviewRow,
  VerificationFileSide,
} from "@/types/verificationReview";

const client = createApiClient({
  baseURL: `${API_BASE_ADMIN}/candidates/verifications`,
  getAuthToken,
  onAuthError: () => clearTokenCache(),
});

/** Only the fields the screen shows, so nothing else in a response is kept or rendered. */
const pickRow = (r: VerificationReviewRow): VerificationReviewRow => ({
  candidateId: r.candidateId,
  userId: r.userId,
  name: r.name,
  email: r.email,
  type: r.type,
  typeLabel: r.typeLabel,
  status: r.status === "verified" || r.status === "rejected" ? r.status : "pending",
  submittedAt: r.submittedAt,
  sides: r.sides,
  frontFileName: r.frontFileName,
  ...(r.backFileName ? { backFileName: r.backFileName } : {}),
  source: r.source === "digilocker" ? "digilocker" : "manual",
  ...(r.source === "digilocker" && r.digilocker
    ? {
        digilocker: {
          name: r.digilocker.name ?? "",
          dob: r.digilocker.dob ?? "",
          ...(r.digilocker.gender ? { gender: r.digilocker.gender } : {}),
          last4: r.digilocker.last4 ?? "",
          ...(r.digilocker.issuer ? { issuer: r.digilocker.issuer } : {}),
          hasPhoto: r.digilocker.hasPhoto === true,
          hasXml: r.digilocker.hasXml === true,
        },
      }
    : {}),
  ...(r.status === "rejected" && r.reviewedAt ? { reviewedAt: r.reviewedAt } : {}),
  ...(r.status === "rejected" && r.rejectReason ? { rejectReason: r.rejectReason } : {}),
});

/** A failed blob request carries its JSON error as a Blob; read the server's message. */
async function blobErrorMessage(e: unknown): Promise<string> {
  const err = e as Error & { original?: { response?: { data?: unknown } } };
  const data = err.original?.response?.data;
  if (data instanceof Blob) {
    try {
      const body = JSON.parse(await data.text()) as { message?: unknown };
      if (typeof body.message === "string" && body.message.trim()) return body.message;
    } catch {
      // not JSON
    }
  }
  return err.message || "Could not load this file.";
}

export const verificationReviewApi = {
  async list(
    params: { status: VerificationReviewFilter; page: number; limit: number },
    signal?: AbortSignal
  ): Promise<VerificationReviewList> {
    const res = await client.get("", {
      params: { status: params.status, page: String(params.page), limit: String(params.limit) },
      signal,
    });
    return { data: (res.data.data ?? []).map(pickRow), pagination: res.data.pagination };
  },

  async approve(candidateId: string, type: string): Promise<VerificationReviewRow> {
    const res = await client.post(
      `/${encodeURIComponent(candidateId)}/${encodeURIComponent(type)}/approve`
    );
    return pickRow(res.data.data);
  },

  /** Rejects a pending manual document. The reason is optional; the candidate sees it. */
  async reject(candidateId: string, type: string, reason?: string): Promise<VerificationReviewRow> {
    const trimmed = reason?.trim();
    const res = await client.post(
      `/${encodeURIComponent(candidateId)}/${encodeURIComponent(type)}/reject`,
      trimmed ? { reason: trimmed } : {}
    );
    return pickRow(res.data.data);
  },

  /** Moves a rejected document back to pending (review fields cleared). */
  async reopen(candidateId: string, type: string): Promise<VerificationReviewRow> {
    const res = await client.post(
      `/${encodeURIComponent(candidateId)}/${encodeURIComponent(type)}/reopen`
    );
    return pickRow(res.data.data);
  },

  /** The stored file for the admin, as bytes. Never a URL from the server. `photo`: DigiLocker only. */
  async getFile(
    candidateId: string,
    type: string,
    side: VerificationFileSide,
    signal?: AbortSignal
  ): Promise<Blob> {
    try {
      const res = await client.get(
        `/${encodeURIComponent(candidateId)}/${encodeURIComponent(type)}/${side}`,
        { responseType: "blob", signal }
      );
      return res.data as Blob;
    } catch (e) {
      throw new Error(await blobErrorMessage(e));
    }
  },
};

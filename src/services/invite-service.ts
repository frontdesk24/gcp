import { randomUUID } from "crypto";
import type { InviteToken } from "../domain/types";
import type { Repositories } from "../repositories/interfaces";

const INVITE_TTL_MS = 72 * 60 * 60 * 1000;

export class InviteService {
  constructor(private readonly repos: Repositories) {}

  async issueInvite(
    prospectId: string,
    now: Date = new Date()
  ): Promise<
    | { status: "created"; token: string; expires_at: string }
    | { status: "existing"; token: string; expires_at: string }
    | { status: "not_found" }
  > {
    const prospect = await this.repos.prospects.findById(prospectId);
    if (!prospect) {
      return { status: "not_found" };
    }

    const existing = await this.repos.invites.findActiveByProspectId(
      prospectId,
      now
    );
    if (existing) {
      return {
        status: "existing",
        token: existing.token,
        expires_at: existing.expires_at,
      };
    }

    const expiresAt = new Date(now.getTime() + INVITE_TTL_MS);
    const invite: InviteToken = {
      token: randomUUID(),
      prospect_id: prospectId,
      expires_at: expiresAt.toISOString(),
      used_at: null,
      created_at: now.toISOString(),
    };

    await this.repos.invites.save(invite);
    return {
      status: "created",
      token: invite.token,
      expires_at: invite.expires_at,
    };
  }

  async consumeInvite(
    token: string,
    now: Date = new Date()
  ): Promise<
    | { status: "used"; prospect_id: string; used_at: string }
    | { status: "not_found" }
    | { status: "expired"; expires_at: string }
    | { status: "already_used"; used_at: string }
  > {
    const invite = await this.repos.invites.findByToken(token);
    if (!invite) {
      return { status: "not_found" };
    }
    if (invite.used_at) {
      return { status: "already_used", used_at: invite.used_at };
    }
    if (new Date(invite.expires_at) <= now) {
      return { status: "expired", expires_at: invite.expires_at };
    }

    const usedAt = now.toISOString();
    await this.repos.invites.markUsed(token, usedAt);
    return { status: "used", prospect_id: invite.prospect_id, used_at: usedAt };
  }
}

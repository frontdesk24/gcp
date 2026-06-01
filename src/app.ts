import express, { type Express, type Request, type Response } from "express";
import { ZodError } from "zod";
import type { Repositories } from "./repositories/interfaces";
import { EventProcessor } from "./services/event-processor";
import { InviteService } from "./services/invite-service";
import { portalEventSchema } from "./validation/event-schema";

export interface AppDependencies {
  repos: Repositories;
}

export function createApp(deps: AppDependencies): Express {
  const app = express();
  app.use(express.json());
  app.use((_req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    next();
  });
  app.options("*", (_req, res) => res.sendStatus(204));

  const eventProcessor = new EventProcessor(deps.repos);
  const inviteService = new InviteService(deps.repos);

  app.post("/events", async (req: Request, res: Response) => {
    try {
      const event = portalEventSchema.parse(req.body);
      const result = await eventProcessor.process(event);

      if (result.status === "duplicate") {
        res.status(200).json({ status: "duplicate", message: "Event already processed" });
        return;
      }
      if (result.status === "ignored") {
        res.status(200).json({ status: "ignored", reason: result.reason });
        return;
      }

      res.status(202).json({ status: "accepted", prospect_id: result.prospect_id });
    } catch (err) {
      if (err instanceof ZodError) {
        res.status(400).json({ error: "validation_failed", details: err.flatten() });
        return;
      }
      throw err;
    }
  });

  app.get("/cockpit/counters", async (_req: Request, res: Response) => {
    const counters = await deps.repos.counters.get();
    res.json(counters);
  });

  app.get("/prospects", async (_req: Request, res: Response) => {
    const prospects = await deps.repos.prospects.findAll();
    res.json({ count: prospects.length, prospects });
  });

  app.post("/prospects/:id/invite", async (req: Request, res: Response) => {
    const result = await inviteService.issueInvite(req.params.id);

    if (result.status === "not_found") {
      res.status(404).json({ error: "prospect_not_found" });
      return;
    }

    const statusCode = result.status === "created" ? 201 : 200;
    res.status(statusCode).json({
      token: result.token,
      expires_at: result.expires_at,
      reused: result.status === "existing",
    });
  });

  const consumeInvite = async (req: Request, res: Response) => {
    const result = await inviteService.consumeInvite(req.params.token);

    if (result.status === "not_found") {
      res.status(404).json({ error: "invite_not_found" });
      return;
    }
    if (result.status === "expired") {
      res.status(410).json({ error: "invite_expired", expires_at: result.expires_at });
      return;
    }
    if (result.status === "already_used") {
      res.status(409).json({ error: "invite_already_used", used_at: result.used_at });
      return;
    }

    res.json({
      status: "used",
      prospect_id: result.prospect_id,
      used_at: result.used_at,
    });
  };

  app.post("/invites/:token/use", consumeInvite);
  app.post("/prospects/invites/:token/use", consumeInvite);

  app.get("/prospects/:id/audit", async (req: Request, res: Response) => {
    const prospect = await deps.repos.prospects.findById(req.params.id);
    if (!prospect) {
      res.status(404).json({ error: "prospect_not_found" });
      return;
    }

    const entries = await deps.repos.audit.findByProspectId(req.params.id);
    res.json({ prospect_id: req.params.id, entries });
  });

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  return app;
}

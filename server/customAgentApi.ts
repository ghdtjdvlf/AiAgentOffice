import { Router } from "express";
import { randomUUID } from "crypto";
import {
  registerCustomAgent,
  updateCustomAgentActivity,
  updateCustomAgentStats,
  removeCustomAgent,
} from "./agentManager.js";
import { getAllSkills, getSkill } from "./skillLoader.js";

const router = Router();

// POST /api/agents/register
// Body: { sessionId?, name, skillId?, role?, description?, parentAgentId?, colors? }
router.post("/agents/register", (req, res) => {
  const body = req.body as {
    sessionId?: string;
    name?: string;
    skillId?: string;
    role?: string;
    description?: string;
    parentAgentId?: number;
    colors?: { primary: string; badge: string };
  };

  if (!body.name) {
    res.status(400).json({ error: "name is required" });
    return;
  }

  const sessionId = body.sessionId ?? randomUUID();

  // If skillId provided, fill defaults from skill definition
  let role = body.role;
  let description = body.description;
  let colors = body.colors;

  if (body.skillId) {
    const skill = getSkill(body.skillId);
    if (skill) {
      role = role ?? skill.role;
      description = description ?? skill.description;
      colors = colors ?? skill.color;
    }
  }

  const agent = registerCustomAgent({
    sessionId,
    name: body.name,
    role: role ?? "worker",
    description,
    colors,
    parentAgentId: body.parentAgentId,
  });

  res.json({ sessionId: agent.sessionId, id: agent.id });
});

// PATCH /api/agents/:sessionId/status
// Body: { activity: "idle" | "typing" | "reading" | "waiting" | "permission" }
router.patch("/agents/:sessionId/status", (req, res) => {
  const { sessionId } = req.params;
  const { activity } = req.body as { activity?: string };

  const valid = ["idle", "typing", "reading", "waiting", "permission"];
  if (!activity || !valid.includes(activity)) {
    res.status(400).json({ error: `activity must be one of: ${valid.join(", ")}` });
    return;
  }

  const ok = updateCustomAgentActivity(sessionId, activity);
  if (!ok) {
    res.status(404).json({ error: "agent not found" });
    return;
  }

  res.json({ ok: true });
});

// PATCH /api/agents/:sessionId/stats
// Body: { inputTokens?, outputTokens?, turnCount?, model? }
router.patch("/agents/:sessionId/stats", (req, res) => {
  const { sessionId } = req.params;
  const ok = updateCustomAgentStats(sessionId, req.body);
  if (!ok) {
    res.status(404).json({ error: "agent not found" });
    return;
  }
  res.json({ ok: true });
});

// DELETE /api/agents/:sessionId
router.delete("/agents/:sessionId", (req, res) => {
  const { sessionId } = req.params;
  const ok = removeCustomAgent(sessionId);
  if (!ok) {
    res.status(404).json({ error: "agent not found" });
    return;
  }
  res.json({ ok: true });
});

// GET /api/skills
router.get("/skills", (_req, res) => {
  res.json(getAllSkills());
});

export { router as customAgentRouter };

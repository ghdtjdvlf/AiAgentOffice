#!/usr/bin/env node
/**
 * Demo agents script
 * Registers demo agents into the office and cycles their activity states.
 *
 * Usage:
 *   node demo/run-demo.js [SERVER_URL]
 *
 * Default SERVER_URL: http://localhost:9876
 */

const BASE_URL = process.argv[2] ?? "http://localhost:9876";

const AGENTS = [
  { name: "Alice", skillId: "planner",    activity: ["idle", "typing", "reading"] },
  { name: "Bob",   skillId: "coder",      activity: ["typing", "reading", "idle", "typing"] },
  { name: "Carol", skillId: "researcher", activity: ["reading", "idle", "reading", "typing"] },
  { name: "Dave",  skillId: "reviewer",   activity: ["idle", "reading", "typing", "idle"] },
];

async function post(path, body) {
  const res = await fetch(`${BASE_URL}/api${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function patch(path, body) {
  const res = await fetch(`${BASE_URL}/api${path}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function main() {
  console.log(`Connecting to ${BASE_URL} ...`);

  // Register all demo agents
  const sessions = [];
  for (const agent of AGENTS) {
    const result = await post("/agents/register", { name: agent.name, skillId: agent.skillId });
    sessions.push({ ...agent, sessionId: result.sessionId, step: 0 });
    console.log(`Registered: ${agent.name} (sessionId=${result.sessionId})`);
  }

  console.log("Demo agents active. Press Ctrl+C to stop.\n");

  // Cycle activity states every 3 seconds
  setInterval(async () => {
    for (const agent of sessions) {
      const activity = agent.activity[agent.step % agent.activity.length];
      agent.step++;
      await patch(`/agents/${agent.sessionId}/status`, { activity });

      // Simulate token usage
      if (activity === "typing") {
        await patch(`/agents/${agent.sessionId}/stats`, {
          inputTokens: Math.floor(Math.random() * 500) + 100,
          outputTokens: Math.floor(Math.random() * 200) + 50,
        });
      }
    }
  }, 3000);
}

main().catch((err) => {
  console.error("Failed to connect:", err.message);
  console.error(`Make sure the server is running at ${BASE_URL}`);
  process.exit(1);
});

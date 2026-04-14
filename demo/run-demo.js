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
  { name: "기획자",   skillId: "planner",    activity: ["idle", "typing", "reading"] },
  { name: "개발자",   skillId: "coder",      activity: ["typing", "reading", "idle", "typing"] },
  { name: "리서처",   skillId: "researcher", activity: ["reading", "idle", "reading", "typing"] },
  { name: "리뷰어",   skillId: "reviewer",   activity: ["idle", "reading", "typing", "idle"] },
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
  console.log(`${BASE_URL} 에 연결 중...`);

  // Register all demo agents
  const sessions = [];
  for (const agent of AGENTS) {
    const result = await post("/agents/register", { name: agent.name, skillId: agent.skillId });
    sessions.push({ ...agent, sessionId: result.sessionId, step: 0 });
    console.log(`등록 완료: ${agent.name} (sessionId=${result.sessionId})`);
  }

  console.log("데모 에이전트 실행 중. 종료하려면 Ctrl+C\n");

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
  console.error("연결 실패:", err.message);
  console.error(`서버가 ${BASE_URL} 에서 실행 중인지 확인하세요`);
  process.exit(1);
});

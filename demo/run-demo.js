#!/usr/bin/env node
/**
 * Demo agents script — 실제 Claude API 토큰 사용량 반영
 *
 * Usage:
 *   ANTHROPIC_API_KEY=sk-ant-... node demo/run-demo.js [SERVER_URL]
 *
 * Default SERVER_URL: http://localhost:9876
 */

import Anthropic from "@anthropic-ai/sdk";

const BASE_URL = process.argv[2] ?? "http://localhost:9876";
const MODEL = "claude-haiku-4-5"; // 데모용: 빠르고 저렴한 모델 사용

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("ANTHROPIC_API_KEY 환경변수를 설정해주세요.");
  process.exit(1);
}

const claude = new Anthropic();

// 각 에이전트 역할에 맞는 짧은 작업 목록
const AGENTS = [
  {
    name: "기획자",
    skillId: "planner",
    tasks: [
      "프로젝트 계획의 핵심 요소 3가지를 한 문장씩 말해줘.",
      "스프린트 회의 아젠다를 3줄로 작성해줘.",
      "팀 목표 설정 시 가장 중요한 점은?",
    ],
  },
  {
    name: "개발자",
    skillId: "coder",
    tasks: [
      "JavaScript로 배열에서 중복을 제거하는 한 줄 코드를 써줘.",
      "REST API 설계 시 URL 명명 규칙을 2가지 알려줘.",
      "비동기 프로그래밍의 장점을 두 문장으로 설명해줘.",
    ],
  },
  {
    name: "리서처",
    skillId: "researcher",
    tasks: [
      "AI 에이전트와 일반 AI의 차이를 두 문장으로 설명해줘.",
      "2025년 AI 트렌드 키워드 3가지를 나열해줘.",
      "멀티에이전트 시스템의 장점 2가지를 말해줘.",
    ],
  },
  {
    name: "리뷰어",
    skillId: "reviewer",
    tasks: [
      "코드 리뷰 시 가장 먼저 확인해야 할 점은?",
      "PR 설명(description)에 꼭 포함해야 할 내용 2가지는?",
      "좋은 변수명의 조건을 한 문장으로 설명해줘.",
    ],
  },
];

async function api(method, path, body) {
  const res = await fetch(`${BASE_URL}/api${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

async function runAgent(agent) {
  const { sessionId } = await api("POST", "/agents/register", {
    name: agent.name,
    skillId: agent.skillId,
  });

  console.log(`등록 완료: ${agent.name} (sessionId=${sessionId})`);

  let taskIndex = 0;

  const loop = async () => {
    const task = agent.tasks[taskIndex % agent.tasks.length];
    taskIndex++;

    // 1. typing 상태로 변경 — Claude에 요청 중
    await api("PATCH", `/agents/${sessionId}/status`, { activity: "typing" });

    try {
      const response = await claude.messages.create({
        model: MODEL,
        max_tokens: 256,
        messages: [{ role: "user", content: task }],
      });

      // 2. 실제 토큰 사용량 업데이트
      await api("PATCH", `/agents/${sessionId}/stats`, {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        turnCount: taskIndex,
        model: MODEL,
      });

      console.log(
        `[${agent.name}] "${task.slice(0, 30)}..." → in:${response.usage.input_tokens} out:${response.usage.output_tokens}`
      );

      // 3. reading 상태 (응답 확인 중)
      await api("PATCH", `/agents/${sessionId}/status`, { activity: "reading" });
      await sleep(2000);

      // 4. idle 상태 (휴식)
      await api("PATCH", `/agents/${sessionId}/status`, { activity: "idle" });
    } catch (err) {
      console.error(`[${agent.name}] Claude API 오류:`, err.message);
      await api("PATCH", `/agents/${sessionId}/status`, { activity: "idle" });
    }

    // 다음 작업까지 랜덤 대기 (5~12초)
    const delay = 5000 + Math.random() * 7000;
    setTimeout(loop, delay);
  };

  // 에이전트마다 시작 시간을 살짝 다르게 (화면이 자연스럽게 보이도록)
  setTimeout(loop, Math.random() * 3000);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  console.log(`${BASE_URL} 에 연결 중...`);
  console.log(`모델: ${MODEL}\n`);

  for (const agent of AGENTS) {
    await runAgent(agent);
  }

  console.log("데모 에이전트 실행 중. 종료하려면 Ctrl+C\n");
}

main().catch((err) => {
  console.error("연결 실패:", err.message);
  console.error(`서버가 ${BASE_URL} 에서 실행 중인지 확인하세요`);
  process.exit(1);
});

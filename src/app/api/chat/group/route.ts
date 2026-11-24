import { prisma } from "@/lib/prisma";
import { getAdapter, type AgentConfig, type ChatMessage } from "@/lib/platform-adapter";
import {
  runAdversarial as runAdversarialExecutor,
  runHierarchical as runHierarchicalExecutor,
  runMentor as runMentorExecutor,
  runPipeline as runPipelineExecutor,
  runStigmergy as runStigmergyExecutor,
  selectOrganizationMode,
  type AgentRunner,
} from "@/lib/swarm/executors";
import { evaluateConsensus, parseBallotVote, tallyBallots } from "@/lib/organization/decision";
import { applyPatchGates } from "@/lib/organization/patches";
import type { ExecutionRecord } from "@/lib/organization/types";

type AgentInfo = { id: string; name: string; systemPrompt: string; model: string; temperature: number; apiKey: string; llmProvider: string; agentPlatform: string };
type StreamController = ReadableStreamDefaultController<Uint8Array>;

async function callLLM(provider: string, apiKey: string, model: string, messages: { role: string; content: string }[], temperature: number): Promise<string> {
  const adapter = getAdapter("openclaw");
  const agentConfig: AgentConfig = {
    id: "group-chat", name: "群聊", systemPrompt: "", model, temperature, apiKey,
    llmProvider: provider, agentPlatform: "openclaw", skills: [], channels: [],
  };
  const chatMsgs: ChatMessage[] = messages.map(m => ({ role: m.role as "system" | "user" | "assistant", content: m.content }));
  let full = "";
  for await (const event of adapter.chatStream(agentConfig, chatMsgs)) {
    if (event.type === "token" && event.content) full += event.content;
    if (event.type === "done") return event.fullContent || full;
    if (event.type === "error") throw new Error(event.error || "LLM 调用失败");
  }
  return full;
}

async function resolveGroupAgents(groupId: string, visited = new Set<string>()): Promise<AgentInfo[]> {
  if (visited.has(groupId)) return [];
  visited.add(groupId);
  const group = await prisma.agentGroup.findUnique({
    where: { id: groupId },
    include: { members: { include: { agent: true } }, childGroups: { include: { childGroup: true } } },
  });
  if (!group) return [];
  const agents: AgentInfo[] = group.members.map((m) => m.agent);
  for (const cg of group.childGroups) {
    const childAgents = await resolveGroupAgents(cg.childGroupId, visited);
    agents.push(...childAgents);
  }
  return agents;
}

function emit(controller: StreamController, encoder: TextEncoder, value: Record<string, unknown>) {
  controller.enqueue(encoder.encode(`data: ${JSON.stringify(value)}\n\n`));
}

function makeRunner(agents: AgentInfo[], conversationId: string, controller: StreamController, encoder: TextEncoder, executionRecords: ExecutionRecord[]): AgentRunner {
  return async (agentId, input) => {
    const agent = agents.find(item => item.id === agentId);
    if (!agent) throw new Error(`Agent ${agentId} not found`);
    try {
      const reply = await callLLM(agent.llmProvider, agent.apiKey, agent.model, [
        { role: "system", content: agent.systemPrompt }, { role: "user", content: input },
      ], agent.temperature);
      const msg = await prisma.message.create({ data: { conversationId, role: "assistant", content: reply, agentName: agent.name } });
      emit(controller, encoder, { type: "agent_reply", agentName: agent.name, content: reply, messageId: msg.id });
      const record: ExecutionRecord = {
        runId: conversationId, planId: "group-chat", stageId: "group", agentId, roleId: agent.id,
        provider: agent.llmProvider, model: agent.model, content: reply, artifacts: [], evidence: [], status: "succeeded", usage: {},
      };
      executionRecords.push(record);
      return record;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Agent 调用失败";
      emit(controller, encoder, { type: "agent_error", agentName: agent.name, error: message });
      const record: ExecutionRecord = {
        runId: conversationId, planId: "group-chat", stageId: "group", agentId, roleId: agent.id,
        provider: agent.llmProvider, model: agent.model, content: "", artifacts: [], evidence: [], status: "failed", usage: {},
        error: { code: "llm_call_failed", message, retryable: false },
      };
      executionRecords.push(record);
      return record;
    }
  };
}

async function executeBasicMode(agents: AgentInfo[], conversationId: string, content: string, mode: string, controller: StreamController, encoder: TextEncoder, executionRecords: ExecutionRecord[]) {
  const run = makeRunner(agents, conversationId, controller, encoder, executionRecords);
  if (mode === "parallel" || mode === "vote") {
    const input = mode === "vote" ? `${content}\n\n请给出理由，并单独一行写 VOTE: support|oppose|abstain。` : content;
    const records = await Promise.all(agents.map(agent => run(agent.id, input)));
    if (mode === "vote") {
      const ballots = records.map(record => {
        const vote = parseBallotVote(record.content);
        return { voterId: record.agentId, vote: vote ?? "invalid", weight: 1 };
      });
      const result = tallyBallots(ballots, { quorum: Math.max(1, agents.length / 2), threshold: 0.5 });
      emit(controller, encoder, {
        type: "vote_summary",
        content: `投票状态：${result.status}；支持 ${result.supportWeight}，反对 ${result.opposeWeight}，弃权 ${result.abstainWeight}。`,
        result,
      });
    }
    return;
  }
  const history: string[] = [];
  const rounds = mode === "relay" ? 1 : 2;
  for (let round = 0; round < rounds; round++) {
    for (const agent of agents) {
      const input = history.length ? `${content}\n\n此前讨论：\n${history.join("\n")}` : content;
      const record = await run(agent.id, input);
      if (record.status === "succeeded") history.push(`[${agent.name}]: ${record.content}`);
    }
  }
}

async function executeStigmergy(agents: AgentInfo[], conversationId: string, content: string, controller: StreamController, encoder: TextEncoder, executionRecords: ExecutionRecord[]) {
  const result = await runStigmergyExecutor(agents.map(agent => agent.id), content, makeRunner(agents, conversationId, controller, encoder, executionRecords));
  emit(controller, encoder, { type: "pheromone_summary", pheromoneCount: result.signals.length, status: result.status, signals: result.signals });
}

async function executeHierarchical(agents: AgentInfo[], conversationId: string, content: string, controller: StreamController, encoder: TextEncoder, executionRecords: ExecutionRecord[]) {
  const leader = agents[0];
  if (!leader) return;
  const result = await runHierarchicalExecutor(leader.id, agents.slice(1).map(agent => agent.id), content, makeRunner(agents, conversationId, controller, encoder, executionRecords));
  emit(controller, encoder, { type: "hierarchy_summary", status: result.status, workerCount: result.workers.length });
}

async function executePipeline(agents: AgentInfo[], conversationId: string, content: string, controller: StreamController, encoder: TextEncoder, executionRecords: ExecutionRecord[]) {
  const result = await runPipelineExecutor(agents.map(agent => agent.id), content, makeRunner(agents, conversationId, controller, encoder, executionRecords));
  if (result.status !== "succeeded") emit(controller, encoder, { type: "pipeline_blocked", status: result.status, completedStages: result.records.length });
}

async function executeConsensus(agents: AgentInfo[], conversationId: string, content: string, controller: StreamController, encoder: TextEncoder, executionRecords: ExecutionRecord[]) {
  const run = makeRunner(agents, conversationId, controller, encoder, executionRecords);
  const records: ExecutionRecord[] = [];
  const history: string[] = [];
  for (let round = 0; round < 3; round++) {
    for (const agent of agents) {
      const input = `${content}\n\n当前讨论：${history.slice(-6).join("\n")}\n请列出仍未解决的关键异议；若无，请写 UNRESOLVED: none。`;
      const record = await run(agent.id, input);
      records.push(record);
      if (record.status === "succeeded") history.push(`[${agent.name}]: ${record.content}`);
    }
  }
  const unresolvedCritical = records.flatMap(record => record.content.split("\n")
    .map(line => line.match(/^\s*UNRESOLVED\s*:\s*(.+)$/i)?.[1]?.trim())
    .filter((value): value is string => !!value && !/^(none|无)$/i.test(value)));
  const result = evaluateConsensus({ unresolvedCritical, evidenceGatePassed: false, roundsUsed: 3, maxRounds: 3, repeatedRounds: 0 });
  emit(controller, encoder, { type: "consensus_summary", result, note: "群聊没有独立的机器证据门禁，因此不得自动宣称收敛。" });
}

async function executeAdversarial(agents: AgentInfo[], conversationId: string, content: string, controller: StreamController, encoder: TextEncoder, executionRecords: ExecutionRecord[]) {
  const half = Math.ceil(agents.length / 2);
  const result = await runAdversarialExecutor(agents.slice(0, half).map(agent => agent.id), agents.slice(half).map(agent => agent.id), content, makeRunner(agents, conversationId, controller, encoder, executionRecords));
  emit(controller, encoder, { type: "adversarial_summary", status: result.status, objectionCount: result.objections.length, defenseCount: result.defenses.length });
}

async function executeMentor(agents: AgentInfo[], conversationId: string, content: string, controller: StreamController, encoder: TextEncoder, executionRecords: ExecutionRecord[]) {
  const mentor = agents[0];
  if (!mentor) return;
  const result = await runMentorExecutor(mentor.id, agents.slice(1).map(agent => agent.id), content, makeRunner(agents, conversationId, controller, encoder, executionRecords));
  emit(controller, encoder, { type: "mentor_summary", attemptCount: result.attempts.length, trainedWeights: result.trainedWeights });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { conversationId, content } = body;
    if (!conversationId || !content?.trim()) {
      return new Response(JSON.stringify({ error: "参数不完整" }), { status: 400, headers: { "Content-Type": "application/json" } });
    }
    const conversation = await prisma.conversation.findUnique({ where: { id: conversationId }, include: { group: true } });
    if (!conversation?.groupId) return new Response(JSON.stringify({ error: "对话未关联群组" }), { status: 400, headers: { "Content-Type": "application/json" } });
    const agents = await resolveGroupAgents(conversation.groupId);
    if (agents.length === 0) return new Response(JSON.stringify({ error: "群组中没有Agent" }), { status: 400, headers: { "Content-Type": "application/json" } });

    const group = conversation.group;
    const selected = selectOrganizationMode({ swarmMode: group?.swarmMode || "basic", mode: group?.mode || "relay", taskSpec: body.taskSpec, architecturePatches: body.architecturePatches });
    const mode = selected.baseMode;
    const swarmMode = selected.swarmMode;
    const organizationPlan = selected.plan;
    if (organizationPlan?.humanControl === "approve" && body.approvalConfirmed !== true) {
      return new Response(JSON.stringify({ error: "approval_required", message: "高风险任务需要明确批准后执行" }), { status: 409, headers: { "Content-Type": "application/json" } });
    }

    await prisma.message.create({ data: { conversationId, role: "user", content: content.trim() } });
    const executionRecords: ExecutionRecord[] = [];
    const stream = new ReadableStream({
      start(controller) {
        const encoder = new TextEncoder();
        (async () => {
          try {
            emit(controller, encoder, { type: "start", agentCount: agents.length, mode, swarmMode, organizationPlan });
            switch (swarmMode) {
              case "stigmergy": await executeStigmergy(agents, conversationId, content, controller, encoder, executionRecords); break;
              case "hierarchical": await executeHierarchical(agents, conversationId, content, controller, encoder, executionRecords); break;
              case "pipeline": await executePipeline(agents, conversationId, content, controller, encoder, executionRecords); break;
              case "consensus": await executeConsensus(agents, conversationId, content, controller, encoder, executionRecords); break;
              case "adversarial": await executeAdversarial(agents, conversationId, content, controller, encoder, executionRecords); break;
              case "mentor": await executeMentor(agents, conversationId, content, controller, encoder, executionRecords); break;
              default: await executeBasicMode(agents, conversationId, content, mode, controller, encoder, executionRecords); break;
            }
            const patchGates = organizationPlan ? applyPatchGates(organizationPlan, executionRecords) : [];
            const status = executionRecords.some(record => record.status !== "succeeded") || patchGates.some(gate => gate.status !== "passed") ? "inconclusive" : "completed";
            await prisma.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
            emit(controller, encoder, { type: "patch_gates", gates: patchGates });
            emit(controller, encoder, { type: "done", status });
          } catch (error: unknown) {
            emit(controller, encoder, { type: "error", error: error instanceof Error ? error.message : "群组聊天失败" });
          } finally { controller.close(); }
        })();
      },
    });
    return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" } });
  } catch (error) {
    console.error("Group chat API error:", error);
    return new Response(JSON.stringify({ error: "群组聊天请求失败" }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
}

export interface Ballot {
  voterId: string;
  vote: "support" | "oppose" | "abstain" | "invalid";
  weight: number;
}

export interface VoteResult {
  status: "accepted" | "rejected" | "inconclusive";
  supportWeight: number;
  opposeWeight: number;
  abstainWeight: number;
  quorumWeight: number;
  invalidVoters: string[];
}

export function tallyBallots(ballots: Ballot[], options: { quorum: number; threshold: number }): VoteResult {
  const seen = new Set<string>();
  const invalidVoters: string[] = [];
  const valid: Ballot[] = [];
  for (const ballot of ballots) {
    if (seen.has(ballot.voterId) || !["support", "oppose", "abstain"].includes(ballot.vote) || !Number.isFinite(ballot.weight) || ballot.weight < 0) {
      if (!invalidVoters.includes(ballot.voterId)) invalidVoters.push(ballot.voterId);
      continue;
    }
    seen.add(ballot.voterId);
    valid.push(ballot);
  }
  const supportWeight = valid.filter(x => x.vote === "support").reduce((n, x) => n + x.weight, 0);
  const opposeWeight = valid.filter(x => x.vote === "oppose").reduce((n, x) => n + x.weight, 0);
  const abstainWeight = valid.filter(x => x.vote === "abstain").reduce((n, x) => n + x.weight, 0);
  const quorumWeight = supportWeight + opposeWeight + abstainWeight;
  const denominator = supportWeight + opposeWeight;
  const ratio = denominator === 0 ? 0 : supportWeight / denominator;
  const status: VoteResult["status"] = invalidVoters.length || quorumWeight < options.quorum || denominator === 0 || ratio === options.threshold
    ? "inconclusive"
    : ratio > options.threshold ? "accepted" : "rejected";
  return { status, supportWeight, opposeWeight, abstainWeight, quorumWeight, invalidVoters };
}

export interface ConsensusResult {
  status: "converged" | "deadlocked" | "inconclusive";
  unresolved: string[];
  reason?: "rounds-or-budget" | "evidence-missing";
}

export function evaluateConsensus(input: { unresolvedCritical: string[]; evidenceGatePassed: boolean; roundsUsed: number; maxRounds: number; repeatedRounds: number }): ConsensusResult {
  if (input.unresolvedCritical.length === 0 && input.evidenceGatePassed) return { status: "converged", unresolved: [] };
  if (input.unresolvedCritical.length && input.repeatedRounds >= 2) return { status: "deadlocked", unresolved: input.unresolvedCritical };
  return {
    status: "inconclusive",
    unresolved: input.unresolvedCritical,
    reason: input.evidenceGatePassed ? "rounds-or-budget" : "evidence-missing",
  };
}


export function parseBallotVote(content: string): Ballot["vote"] | null {
  const english = content.match(/(?:^|\n)\s*VOTE\s*:\s*(support|oppose|abstain)\b/i);
  if (english) return english[1].toLowerCase() as Ballot["vote"];
  const chinese = content.match(/(?:^|\n)\s*投票\s*[：:]\s*(支持|反对|弃权)/);
  if (chinese) return chinese[1] === "支持" ? "support" : chinese[1] === "反对" ? "oppose" : "abstain";
  return null;
}

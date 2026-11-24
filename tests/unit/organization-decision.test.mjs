import { expect, test } from "bun:test";
import { tallyBallots, evaluateConsensus, parseBallotVote } from "../../src/lib/organization/decision.ts";

test("ballot parsing accepts only explicit votes", () => {
  expect(parseBallotVote("分析\nVOTE: support\n理由：证据充分")).toBe("support");
  expect(parseBallotVote("投票：反对")).toBe("oppose");
  expect(parseBallotVote("VOTE: abstain")).toBe("abstain");
  expect(parseBallotVote("我支持这个方向")).toBeNull();
});

test("vote handles weights, abstention and ties", () => {
  const tied = tallyBallots([
    { voterId: "a", vote: "support", weight: 1 },
    { voterId: "b", vote: "oppose", weight: 1 },
    { voterId: "c", vote: "abstain", weight: 4 },
  ], { quorum: 1, threshold: 0.5 });
  expect(tied.status).toBe("inconclusive");
  expect(tied.supportWeight).toBe(1);
  expect(tied.quorumWeight).toBe(6);
});

test("weighted support passes only above threshold and quorum", () => {
  const result = tallyBallots([
    { voterId: "a", vote: "support", weight: 2 },
    { voterId: "b", vote: "oppose", weight: 1 },
  ], { quorum: 2, threshold: 0.5 });
  expect(result.status).toBe("accepted");
});

test("invalid and duplicate ballots do not decide", () => {
  const result = tallyBallots([{ voterId: "a", vote: "bad" }, { voterId: "a", vote: "support" }], { quorum: 1, threshold: 0.5 });
  expect(result.status).toBe("inconclusive");
  expect(result.invalidVoters).toEqual(["a"]);
});

test("consensus distinguishes convergence and unresolved objections", () => {
  expect(evaluateConsensus({ unresolvedCritical: [], evidenceGatePassed: true, roundsUsed: 2, maxRounds: 3, repeatedRounds: 0 }).status).toBe("converged");
  expect(evaluateConsensus({ unresolvedCritical: ["符号"], evidenceGatePassed: true, roundsUsed: 3, maxRounds: 3, repeatedRounds: 2 }).status).toBe("deadlocked");
  expect(evaluateConsensus({ unresolvedCritical: [], evidenceGatePassed: false, roundsUsed: 3, maxRounds: 3, repeatedRounds: 0 }).status).toBe("inconclusive");
});

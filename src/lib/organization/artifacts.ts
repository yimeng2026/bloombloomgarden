import { createHash, randomUUID } from "node:crypto";
import type { ExecutionRecord } from "./types";

export interface Artifact {
  artifactId: string;
  uri: string;
  sha256: string;
  mediaType: string;
  content: string;
}

export interface SharedSignal {
  summary: string;
  artifactIds: string[];
  contentLength: number;
  status: ExecutionRecord["status"];
  unresolved: string[];
}

export function createArtifact(content: string, mediaType = "text/markdown"): Artifact {
  const sha256 = createHash("sha256").update(content).digest("hex");
  const artifactId = randomUUID();
  return { artifactId, uri: `artifact://${artifactId}`, sha256, mediaType, content };
}

export function createSignal(record: ExecutionRecord): SharedSignal {
  return {
    summary: record.content.slice(0, 500),
    artifactIds: record.artifacts.map(x => x.artifactId),
    contentLength: record.content.length,
    status: record.status,
    unresolved: record.evidence.filter(x => x.status !== "supported").map(x => x.claim),
  };
}

import type { PipelineStage } from "./types";

const STAGE_RANK: Record<PipelineStage, number> = {
  inquiries: 0,
  sightseeing: 1,
  candidates: 2,
  contract_negotiation: 3,
};

export function initialPipelineStage(): PipelineStage {
  return "inquiries";
}

/** Advance funnel stage monotonically (never move backward). */
export function advancePipelineStage(
  current: PipelineStage,
  target: PipelineStage
): PipelineStage {
  return STAGE_RANK[target] > STAGE_RANK[current] ? target : current;
}

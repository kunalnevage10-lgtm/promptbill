import {
  MODELS,
  ModelSpec,
  QualityRequirement,
  TaskType,
  getModelById,
} from "./models";

export interface WorkloadLine {
  id: string;
  label: string;
  currentModelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** 0 to 1 (e.g., 0.6 means 60% of input tokens are a repeated prefix) */
  repeatedPrefixShare: number;
  /** 0 to 1 (e.g., 0.3 means 30% of requests can wait up to 24h) */
  batchableShare: number;
}

export interface ModelOptionComparison {
  model: ModelSpec;
  monthlyCost: number;
  qualityTierLabel: string;
  tradeOff: string;
}

export interface LineOptimizationResult {
  lineId: string;
  label: string;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  currentMonthlyCost: number;
  /** Optimized cost using standard API levers (before Meterline 20% discount) */
  optimizedMonthlyCost: number;
  /** Final cost after Meterline's flat 20% committed-capacity discount */
  meterlineMonthlyCost: number;
  levers: {
    downgrade: number;
    routing: number;
    caching: number;
    batch: number;
    committedCapacity: number;
  };
  totalMonthlySavings: number;
  reason: string;
  topOptions: ModelOptionComparison[];
}

export interface OptimizationReport {
  lines: LineOptimizationResult[];
  currentMonthlySpend: number;
  optimizedMonthlySpend: number;
  meterlineMonthlySpend: number;
  monthlySavingsBeforeMeterline: number;
  totalMonthlySavings: number;
  annualSavings: number;
  leverTotals: {
    downgrade: number;
    routing: number;
    caching: number;
    batch: number;
    committedCapacity: number;
  };
  /** True if total monthly savings > $1,000 */
  showMeterlineCta: boolean;
  /** True if total monthly savings < $50 */
  isAlreadyEfficient: boolean;
}

/** Assumed routing split: 40% of requests are simple enough for a small model */
export const ROUTING_EASY_SHARE = 0.4;
/** Meterline flat committed-capacity discount */
export const METERLINE_DISCOUNT = 0.2;

const QUALITY_THRESHOLD: Record<QualityRequirement, 1 | 2 | 3> = {
  frontier: 3,
  good_enough: 2,
  cheapest: 1,
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function calculateBaseMonthlyCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number
): number {
  const totalInputMillions = (requestsPerMonth * avgInputTokens) / 1_000_000;
  const totalOutputMillions = (requestsPerMonth * avgOutputTokens) / 1_000_000;
  return (
    totalInputMillions * model.inputPer1M +
    totalOutputMillions * model.outputPer1M
  );
}

function getCheapestSmallModel(
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number
): ModelSpec {
  const smallModels = MODELS.filter((m) => m.tier === "small");
  return smallModels.reduce((best, curr) => {
    const bestCost = calculateBaseMonthlyCost(
      best,
      requestsPerMonth,
      avgInputTokens,
      avgOutputTokens
    );
    const currCost = calculateBaseMonthlyCost(
      curr,
      requestsPerMonth,
      avgInputTokens,
      avgOutputTokens
    );
    return currCost < bestCost ? curr : best;
  });
}

function getQualityLabel(score: 1 | 2 | 3): string {
  if (score === 3) return "Frontier";
  if (score === 2) return "Mid-Tier / Strong";
  return "Budget / Fast";
}

function getTradeOffNote(
  candidate: ModelSpec,
  current: ModelSpec,
  taskType: TaskType
): string {
  if (candidate.id === current.id) {
    return "Your current baseline model; zero migration effort.";
  }
  const scoreDiff =
    candidate.qualityScore[taskType] - current.qualityScore[taskType];
  if (scoreDiff >= 0) {
    return `Matches or exceeds quality for this task at lower cost; requires ${candidate.providerName} API key.`;
  }
  return `Lower cost with slightly less reasoning depth; best validated on a 50-prompt eval set first.`;
}

export function optimizeWorkloadLine(
  line: WorkloadLine
): LineOptimizationResult {
  const currentModel = getModelById(line.currentModelId);
  if (!currentModel) {
    throw new Error(`Unknown model ID: ${line.currentModelId}`);
  }

  const requiredScore = QUALITY_THRESHOLD[line.qualityRequirement];
  const currentMonthlyCost = calculateBaseMonthlyCost(
    currentModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );

  // Eligible models that meet the quality requirement for this task
  const eligibleModels = MODELS.filter(
    (m) => m.qualityScore[line.taskType] >= requiredScore
  ).sort(
    (a, b) =>
      calculateBaseMonthlyCost(
        a,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens
      ) -
      calculateBaseMonthlyCost(
        b,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens
      )
  );

  // 1. Model Downgrade Lever
  const cheapestEligible = eligibleModels[0] ?? currentModel;
  const cheapestEligibleCost = calculateBaseMonthlyCost(
    cheapestEligible,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );

  const shouldDowngrade = cheapestEligibleCost < currentMonthlyCost;
  const activeModel = shouldDowngrade ? cheapestEligible : currentModel;
  const postDowngradeCost = shouldDowngrade
    ? cheapestEligibleCost
    : currentMonthlyCost;
  const downgradeSavings = Math.max(0, currentMonthlyCost - postDowngradeCost);

  // 2. Routing Lever (applied to post-downgrade model; skipped if already small)
  let routingSavings = 0;
  let postRoutingCost = postDowngradeCost;
  if (activeModel.tier !== "small" && line.qualityRequirement !== "cheapest") {
    const smallModel = getCheapestSmallModel(
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens
    );
    const smallCostFull = calculateBaseMonthlyCost(
      smallModel,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens
    );
    if (smallCostFull < postDowngradeCost) {
      routingSavings =
        ROUTING_EASY_SHARE * (postDowngradeCost - smallCostFull);
      postRoutingCost = postDowngradeCost - routingSavings;
    }
  }

  // 3. Prompt Caching Lever (applied ONLY to the active model's remaining traffic)
  let cachingSavings = 0;
  const clampedPrefix = Math.min(1, Math.max(0, line.repeatedPrefixShare));
  if (activeModel.cacheReadPer1M !== null && clampedPrefix > 0) {
    // Only the non-routed share stays on activeModel
    const activeTrafficShare =
      routingSavings > 0 ? 1 - ROUTING_EASY_SHARE : 1;
    const totalInputMillions =
      (line.requestsPerMonth * line.avgInputTokens * activeTrafficShare) /
      1_000_000;
    const cachedInputMillions = totalInputMillions * clampedPrefix;
    const standardPrefixCost = cachedInputMillions * activeModel.inputPer1M;
    const cachedPrefixCost = cachedInputMillions * activeModel.cacheReadPer1M;
    cachingSavings = Math.max(0, standardPrefixCost - cachedPrefixCost);
  }
  const postCachingCost = Math.max(0, postRoutingCost - cachingSavings);

  // 4. Batch Pricing Lever (applied ONLY to batchable share of post-caching cost)
  const clampedBatch = Math.min(1, Math.max(0, line.batchableShare));
  const batchSavings =
    activeModel.batchDiscount > 0 && clampedBatch > 0
      ? postCachingCost * clampedBatch * activeModel.batchDiscount
      : 0;
  const optimizedMonthlyCost = Math.max(0, postCachingCost - batchSavings);

  // 5. Meterline Committed Capacity (flat 20% off optimized list price)
  const committedCapacitySavings = optimizedMonthlyCost * METERLINE_DISCOUNT;
  const meterlineMonthlyCost = Math.max(
    0,
    optimizedMonthlyCost - committedCapacitySavings
  );

  const totalMonthlySavings = Math.max(
    0,
    currentMonthlyCost - meterlineMonthlyCost
  );

  // Build concise 1-sentence reason
  const reasonParts: string[] = [];
  if (shouldDowngrade) {
    reasonParts.push(
      `Switch from ${currentModel.name} to ${activeModel.name} to match your quality tier at a lower token rate`
    );
  } else {
    reasonParts.push(`Keep ${activeModel.name} as your primary model`);
  }
  if (cachingSavings > 0) {
    reasonParts.push(
      `cache the ${Math.round(clampedPrefix * 100)}% repeated prefix`
    );
  }
  if (batchSavings > 0) {
    reasonParts.push(
      `move ${Math.round(clampedBatch * 100)}% of traffic to 24h batch pricing`
    );
  }
  const reason = `${reasonParts.join(", ")}.`;

  // Top 3 model options comparison
  const topOptions: ModelOptionComparison[] = eligibleModels
    .slice(0, 3)
    .map((m) => ({
      model: m,
      monthlyCost: round2(
        calculateBaseMonthlyCost(
          m,
          line.requestsPerMonth,
          line.avgInputTokens,
          line.avgOutputTokens
        )
      ),
      qualityTierLabel: getQualityLabel(m.qualityScore[line.taskType]),
      tradeOff: getTradeOffNote(m, currentModel, line.taskType),
    }));

  return {
    lineId: line.id,
    label: line.label,
    currentModel,
    recommendedModel: activeModel,
    currentMonthlyCost: round2(currentMonthlyCost),
    optimizedMonthlyCost: round2(optimizedMonthlyCost),
    meterlineMonthlyCost: round2(meterlineMonthlyCost),
    levers: {
      downgrade: round2(downgradeSavings),
      routing: round2(routingSavings),
      caching: round2(cachingSavings),
      batch: round2(batchSavings),
      committedCapacity: round2(committedCapacitySavings),
    },
    totalMonthlySavings: round2(totalMonthlySavings),
    reason,
    topOptions,
  };
}

export function optimizeWorkload(lines: WorkloadLine[]): OptimizationReport {
  const results = lines.map(optimizeWorkloadLine);

  const currentMonthlySpend = round2(
    results.reduce((sum, r) => sum + r.currentMonthlyCost, 0)
  );
  const optimizedMonthlySpend = round2(
    results.reduce((sum, r) => sum + r.optimizedMonthlyCost, 0)
  );
  const meterlineMonthlySpend = round2(
    results.reduce((sum, r) => sum + r.meterlineMonthlyCost, 0)
  );

  const leverTotals = {
    downgrade: round2(results.reduce((s, r) => s + r.levers.downgrade, 0)),
    routing: round2(results.reduce((s, r) => s + r.levers.routing, 0)),
    caching: round2(results.reduce((s, r) => s + r.levers.caching, 0)),
    batch: round2(results.reduce((s, r) => s + r.levers.batch, 0)),
    committedCapacity: round2(
      results.reduce((s, r) => s + r.levers.committedCapacity, 0)
    ),
  };

  const monthlySavingsBeforeMeterline = round2(
    Math.max(0, currentMonthlySpend - optimizedMonthlySpend)
  );
  const totalMonthlySavings = round2(
    Math.max(0, currentMonthlySpend - meterlineMonthlySpend)
  );
  const annualSavings = round2(totalMonthlySavings * 12);

  return {
    lines: results,
    currentMonthlySpend,
    optimizedMonthlySpend,
    meterlineMonthlySpend,
    monthlySavingsBeforeMeterline,
    totalMonthlySavings,
    annualSavings,
    leverTotals,
    showMeterlineCta: totalMonthlySavings > 1000,
    isAlreadyEfficient: totalMonthlySavings < 50,
  };
}
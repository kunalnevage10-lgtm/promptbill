import { describe, expect, it } from "vitest";
import {
  METERLINE_DISCOUNT,
  ROUTING_EASY_SHARE,
  calculateBaseMonthlyCost,
  optimizeWorkload,
  optimizeWorkloadLine,
} from "./costEngine";
import { getModelById } from "./models";
import { validateIntakePayload } from "./schema";

describe("costEngine", () => {
  it("calculates baseline monthly cost accurately for GPT-4o", () => {
    const gpt4o = getModelById("gpt-4o");
    expect(gpt4o).toBeDefined();
    // 100k reqs * 1000 in = 100M in ($250), 100k reqs * 500 out = 50M out ($500)
    const cost = calculateBaseMonthlyCost(gpt4o!, 100_000, 1_000, 500);
    expect(cost).toBeCloseTo(750, 2);
  });

  it("applies waterfall levers without double-counting caching or routing", () => {
    const result = optimizeWorkloadLine({
      id: "line-1",
      label: "Ticket tagging",
      currentModelId: "gpt-4o",
      requestsPerMonth: 100_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 500,
      taskType: "classification_extraction",
      qualityRequirement: "frontier",
      repeatedPrefixShare: 0.5,
      batchableShare: 0.4,
    });

    // Cheapest frontier model for classification_extraction is Gemini 2.5 Flash ($45)
    expect(result.recommendedModel.id).toBe("gemini-2.5-flash");
    expect(result.levers.downgrade).toBeCloseTo(705, 1);

    // Routing uses 40% share between Gemini 2.5 Flash ($45) and Llama 3.1 8B Groq ($9)
    expect(result.levers.routing).toBeCloseTo(
      ROUTING_EASY_SHARE * (45 - 9),
      1
    );

    // Caching must apply ONLY to active model's non-routed traffic (60%), NOT GPT-4o ($62.50)
    expect(result.levers.caching).toBeLessThan(10);
    expect(result.levers.caching).toBeCloseTo(3.38, 1);

    // Meterline flat 20% applies on top of post-batch optimized cost
    expect(result.levers.committedCapacity).toBeCloseTo(
      result.optimizedMonthlyCost * METERLINE_DISCOUNT,
      1
    );

    // Waterfall conservation check: sum of levers == total savings (rounding tolerance <= $0.05)
    const leverSum =
      result.levers.downgrade +
      result.levers.routing +
      result.levers.caching +
      result.levers.batch +
      result.levers.committedCapacity;
    expect(Math.abs(leverSum - result.totalMonthlySavings)).toBeLessThanOrEqual(
      0.05
    );
  });

  it("flags an already-efficient small-model workload honestly", () => {
    const report = optimizeWorkload([
      {
        id: "line-small",
        label: "Fast classification",
        currentModelId: "llama-3.1-8b-groq",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest",
        repeatedPrefixShare: 0.8,
        batchableShare: 0,
      },
    ]);

    expect(report.isAlreadyEfficient).toBe(true);
    expect(report.showMeterlineCta).toBe(false);
    expect(report.leverTotals.downgrade).toBe(0);
    expect(report.leverTotals.routing).toBe(0);
    expect(report.leverTotals.caching).toBe(0); // Groq has no cacheReadPer1M
  });

  it("surfaces Meterline CTA when monthly savings exceed $1,000", () => {
    const report = optimizeWorkload([
      {
        id: "line-big",
        label: "Support chat",
        currentModelId: "gpt-4o",
        requestsPerMonth: 1_000_000,
        avgInputTokens: 500,
        avgOutputTokens: 200,
        taskType: "chat",
        qualityRequirement: "frontier",
        repeatedPrefixShare: 0.3,
        batchableShare: 0.2,
      },
    ]);

    expect(report.showMeterlineCta).toBe(true);
    expect(report.isAlreadyEfficient).toBe(false);
    expect(report.annualSavings).toBeCloseTo(
      report.totalMonthlySavings * 12,
      1
    );
  });

  it("skips routing when active model is already in the small tier", () => {
    const result = optimizeWorkloadLine({
      id: "line-already-small",
      label: "Tiny tagger",
      currentModelId: "llama-3.1-8b-groq",
      requestsPerMonth: 200_000,
      avgInputTokens: 300,
      avgOutputTokens: 100,
      taskType: "classification_extraction",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0,
      batchableShare: 0,
    });

    expect(result.levers.routing).toBe(0);
  });

  it("sets batch savings to 0 when the active model does not support batch pricing", () => {
    const result = optimizeWorkloadLine({
      id: "line-deepseek",
      label: "Nightly reasoning",
      currentModelId: "gpt-4o",
      requestsPerMonth: 1_000_000,
      avgInputTokens: 500,
      avgOutputTokens: 200,
      taskType: "chat",
      qualityRequirement: "frontier",
      repeatedPrefixShare: 0,
      batchableShare: 0.9,
    });

    expect(result.recommendedModel.id).toBe("deepseek-r1");
    expect(result.levers.batch).toBe(0);
  });

  it("throws a clear error when given an unknown model ID", () => {
    expect(() =>
      optimizeWorkloadLine({
        id: "bad-line",
        label: "Broken",
        currentModelId: "non-existent-model",
        requestsPerMonth: 1_000,
        avgInputTokens: 100,
        avgOutputTokens: 100,
        taskType: "chat",
        qualityRequirement: "frontier",
        repeatedPrefixShare: 0,
        batchableShare: 0,
      })
    ).toThrow(/Unknown model ID/);
  });
});

describe("intake schema validation", () => {
  it("accepts a valid structured LLM workload payload", () => {
    const parsed = validateIntakePayload({
      lines: [
        {
          id: "support-bot",
          label: "Customer support bot",
          currentModelId: "gpt-4o",
          requestsPerMonth: 40_000,
          avgInputTokens: 1_200,
          avgOutputTokens: 350,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 0.6,
          batchableShare: 0,
          inferredFields: ["avgInputTokens", "avgOutputTokens"],
        },
      ],
      notes: "Token counts estimated from typical support chat lengths.",
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects invalid model IDs, empty lines, and out-of-range shares", () => {
    const badModel = validateIntakePayload({
      lines: [
        {
          id: "bad-1",
          label: "Invalid model",
          currentModelId: "gpt-99-ultra",
          requestsPerMonth: 100,
          avgInputTokens: 100,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "frontier",
          repeatedPrefixShare: 0.5,
          batchableShare: 0.2,
        },
      ],
    });
    expect(badModel.success).toBe(false);

    const badShare = validateIntakePayload({
      lines: [
        {
          id: "bad-2",
          label: "Out of range",
          currentModelId: "gpt-4o",
          requestsPerMonth: -50,
          avgInputTokens: 100,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "frontier",
          repeatedPrefixShare: 1.5,
          batchableShare: 0.2,
        },
      ],
    });
    expect(badShare.success).toBe(false);

    const emptyLines = validateIntakePayload({ lines: [] });
    expect(emptyLines.success).toBe(false);
  });
});
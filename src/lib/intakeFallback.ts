import { MODELS, QualityRequirement, TaskType } from "./models";
import {
  ValidatedIntakeResponse,
  ValidatedWorkloadLine,
  validateIntakePayload,
} from "./schema";

const DEFAULT_TOKENS_BY_TASK: Record<TaskType, { input: number; output: number }> = {
  chat: { input: 800, output: 250 },
  classification_extraction: { input: 400, output: 50 },
  summarisation: { input: 2000, output: 300 },
  code_generation: { input: 1500, output: 600 },
  rag_qa: { input: 2500, output: 350 },
  agentic_multistep: { input: 3000, output: 700 },
};

const TASK_DISPLAY_LABEL: Record<TaskType, string> = {
  chat: "Chat / Support",
  classification_extraction: "Classification / Extraction",
  summarisation: "Summarisation",
  code_generation: "Code Generation",
  rag_qa: "RAG QA",
  agentic_multistep: "Agentic Workflow",
};

const MODEL_PATTERNS: Array<{ pattern: RegExp; modelId: string }> = [
  // OpenAI
  { pattern: /\bgpt[- ]?4o[- ]?mini\b|\b4o[- ]?mini\b/i, modelId: "gpt-4o-mini" },
  { pattern: /\bgpt[- ]?4\.1[- ]?mini\b|\b4\.1[- ]?mini\b/i, modelId: "gpt-4.1-mini" },
  { pattern: /\bgpt[- ]?4o\b|\bgpt4o\b|\bgpt[- ]?4\b|\bopenai\b|\bchatgpt\b/i, modelId: "gpt-4o" },
  // Anthropic
  { pattern: /\bclaude[- ]?3\.5[- ]?sonnet\b|\b3\.5[- ]?sonnet\b|\bclaude[- ]?sonnet\b|\bsonnet\b/i, modelId: "claude-3-5-sonnet" },
  { pattern: /\bclaude[- ]?3\.5[- ]?haiku\b|\b3\.5[- ]?haiku\b/i, modelId: "claude-3-5-haiku" },
  { pattern: /\bclaude[- ]?3[- ]?haiku\b|\bclaude[- ]?haiku\b|\bhaiku\b/i, modelId: "claude-3-haiku" },
  { pattern: /\bclaude\b|\banthropic\b/i, modelId: "claude-3-5-sonnet" },
  // Google
  { pattern: /\bgemini[- ]?2\.0[- ]?flash[- ]?lite\b|\bflash[- ]?lite\b/i, modelId: "gemini-2.0-flash-lite" },
  { pattern: /\bgemini[- ]?2\.5[- ]?flash\b|\bgemini[- ]?flash\b|\bflash\b/i, modelId: "gemini-2.5-flash" },
  { pattern: /\bgemini[- ]?2\.5[- ]?pro\b|\bgemini[- ]?pro\b|\bgemini\b/i, modelId: "gemini-2.5-pro" },
  // Mistral
  { pattern: /\bmistral[- ]?large\b/i, modelId: "mistral-large" },
  { pattern: /\bministral[- ]?8b\b|\bministral\b/i, modelId: "ministral-8b" },
  { pattern: /\bmistral[- ]?small\b|\bmistral\b/i, modelId: "mistral-small" },
  // DeepSeek
  { pattern: /\bdeepseek[- ]?r1\b|\bdeepseek[- ]?reasoner\b|\br1\b/i, modelId: "deepseek-r1" },
  { pattern: /\bdeepseek[- ]?(?:chat[- ]?)?off[- ]?peak\b|\boff[- ]?peak\b/i, modelId: "deepseek-chat-offpeak" },
  { pattern: /\bdeepseek[- ]?(?:chat|v3)?\b/i, modelId: "deepseek-chat" },
  // Groq (Llama)
  { pattern: /\bllama[- ]?3\.3[- ]?70b\b|\bllama[- ]?3\.3\b|\b70b\b/i, modelId: "llama-3.3-70b-groq" },
  { pattern: /\bllama[- ]?4[- ]?scout\b|\bllama[- ]?4\b|\bscout\b/i, modelId: "llama-4-scout-groq" },
  { pattern: /\bllama[- ]?3\.1[- ]?8b\b|\bllama\b|\bgroq\b/i, modelId: "llama-3.1-8b-groq" },
];

function parseScaledNumber(rawNum: string, suffix?: string): number {
  const base = Number(rawNum.replace(/,/g, ""));
  if (!Number.isFinite(base)) return 0;
  const normalized = (suffix ?? "").toLowerCase();
  if (normalized === "b" || normalized === "billion") return base * 1_000_000_000;
  if (normalized === "m" || normalized === "million") return base * 1_000_000;
  if (normalized === "k") return base * 1_000;
  return base;
}

function detectModelId(text: string): { modelId: string; inferred: boolean } {
  for (const entry of MODEL_PATTERNS) {
    if (entry.pattern.test(text)) {
      return { modelId: entry.modelId, inferred: false };
    }
  }
  return { modelId: "gpt-4o", inferred: true };
}

function detectTaskType(text: string): { taskType: TaskType; inferred: boolean } {
  if (/\b(agent|agentic|tool[- ]?call|workflow|multi[- ]?step|autonomous)\b/i.test(text)) {
    return { taskType: "agentic_multistep", inferred: false };
  }
  if (/\b(code|coding|copilot|pr review|debug|refactor|sql|programming|dev assistant)\b/i.test(text)) {
    return { taskType: "code_generation", inferred: false };
  }
  if (/\b(rag|retrieval|knowledge base|vector|docs?\s*q&a|internal docs)\b/i.test(text)) {
    return { taskType: "rag_qa", inferred: false };
  }
  if (/\b(classif|extract|tag|triage|moderat|sentiment|label|parse|entity|routing)\b/i.test(text)) {
    return { taskType: "classification_extraction", inferred: false };
  }
  if (/\b(summar|digest|tldr|recap|meeting notes)\b/i.test(text)) {
    return { taskType: "summarisation", inferred: false };
  }
  if (/\b(chat|support|bot|assistant|conversation|helpdesk|reply|replies|customer)\b/i.test(text)) {
    return { taskType: "chat", inferred: false };
  }
  return { taskType: "chat", inferred: true };
}

function detectQualityRequirement(text: string): {
  quality: QualityRequirement;
  inferred: boolean;
} {
  if (/\b(cheapest|lowest cost|budget|ultra cheap|minimum cost)\b/i.test(text)) {
    return { quality: "cheapest", inferred: false };
  }
  if (
    /\b(frontier|highest quality|max quality|best quality|mission critical|high stakes|no downgrade|strict quality|top tier)\b/i.test(
      text
    )
  ) {
    return { quality: "frontier", inferred: false };
  }
  if (/\b(good enough|balanced|mid[- ]?tier|similar quality|acceptable|comparable)\b/i.test(text)) {
    return { quality: "good_enough", inferred: false };
  }
  return { quality: "good_enough", inferred: true };
}

function detectRequestsPerMonth(text: string): {
  requests: number;
  inferred: boolean;
  convertedFromDaily: boolean;
} {
  const periodMatch = text.match(
    /(?<![.\da-zA-Z-])(\d[\d,]*(?:\.\d+)?)(?:\s*(k|m|b|million|billion))?\b(?!%)(?:\s+(?!tokens?\b)[a-zA-Z][a-zA-Z0-9&-]*){0,6}\s*(?:\/|per)\s*(month|mo|day)\b/i
  );
  if (periodMatch?.[1]) {
    const raw = parseScaledNumber(periodMatch[1], periodMatch[2]);
    const isDaily = (periodMatch[3] ?? "").toLowerCase() === "day";
    const monthly = isDaily ? raw * 30 : raw;
    if (monthly >= 1) {
      return {
        requests: Math.min(1_000_000_000, Math.round(monthly)),
        inferred: false,
        convertedFromDaily: isDaily,
      };
    }
  }

  const unitMatch = text.match(
    /(?<![.\da-zA-Z-])(\d[\d,]*(?:\.\d+)?)(?:\s*(k|m|b|million|billion))?\b(?!%)(?:\s+(?!tokens?\b|on\b|pro\b|flash\b|mini\b|sonnet\b|haiku\b|large\b|small\b|scout\b|lite\b)[a-zA-Z][a-zA-Z&-]*){0,5}\s+(?:requests?|reqs?|calls?|messages?|msgs?|runs?|chats?|prompts?|tickets?|queries|completions?|emails?|conversations?|summaries|summarizations?)\b/i
  );
  if (unitMatch?.[1]) {
    const raw = parseScaledNumber(unitMatch[1], unitMatch[2]);
    if (raw >= 1) {
      return {
        requests: Math.min(1_000_000_000, Math.round(raw)),
        inferred: false,
        convertedFromDaily: false,
      };
    }
  }

  return { requests: 50_000, inferred: true, convertedFromDaily: false };
}

function detectTokens(
  text: string,
  kind: "input" | "output",
  fallback: number
): { tokens: number; inferred: boolean } {
  const patterns =
    kind === "input"
      ? [
          /(\d[\d,]*(?:\.\d+)?)\s*(k|m)?\s*(?:avg\s+|average\s+)?(?:input|prompt|in)\s+tokens?\b/i,
          /(?:input|prompt)\s*(?:tokens?)?\s*[:=~]\s*(\d[\d,]*(?:\.\d+)?)\s*(k|m)?/i,
          /(\d[\d,]*(?:\.\d+)?)\s*(k|m)?\s+in\s*(?:[,/]|(?=\s+\d))/i,
        ]
      : [
          /(\d[\d,]*(?:\.\d+)?)\s*(k|m)?\s*(?:avg\s+|average\s+)?(?:output|completion|out)\s+tokens?\b/i,
          /(?:output|completion)\s*(?:tokens?)?\s*[:=~]\s*(\d[\d,]*(?:\.\d+)?)\s*(k|m)?/i,
          /(\d[\d,]*(?:\.\d+)?)\s*(k|m)?\s+out\b/i,
        ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      const value = parseScaledNumber(match[1], match[2]);
      if (value >= 1) {
        return {
          tokens: Math.min(1_000_000, Math.round(value)),
          inferred: false,
        };
      }
    }
  }

  return { tokens: fallback, inferred: true };
}

function detectShare(
  text: string,
  patterns: RegExp[]
): { share: number; inferred: boolean } {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      const pct = Number(match[1]);
      if (Number.isFinite(pct) && pct >= 0 && pct <= 100) {
        return { share: Number((pct / 100).toFixed(2)), inferred: false };
      }
    }
  }
  return { share: 0, inferred: true };
}

function buildLabel(clause: string, modelId: string, taskType: TaskType): string {
  const cleaned = clause
    .replace(/^(?:[-*•]+\s*|\d+[.)]\s+)/, "")
    .trim();
  if (cleaned.length >= 3) {
    return cleaned.length > 60 ? `${cleaned.slice(0, 57).trimEnd()}...` : cleaned;
  }
  const modelName = MODELS.find((m) => m.id === modelId)?.name ?? modelId;
  return `${modelName} ${TASK_DISPLAY_LABEL[taskType]}`;
}

export function parsePlainEnglishFallback(rawText: string): ValidatedIntakeResponse {
  const clauses = rawText
    .split(/(?:\r?\n)+|;+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .slice(0, 10);

  const sourceClauses = clauses.length > 0 ? clauses : [rawText.trim() || "LLM workload"];
  let convertedAnyDaily = false;

  const lines: ValidatedWorkloadLine[] = sourceClauses.map((clause, index) => {
    const inferredFields: string[] = [];

    const modelResult = detectModelId(clause);
    if (modelResult.inferred) inferredFields.push("currentModelId");

    const taskResult = detectTaskType(clause);
    if (taskResult.inferred) inferredFields.push("taskType");

    const qualityResult = detectQualityRequirement(clause);
    if (qualityResult.inferred) inferredFields.push("qualityRequirement");

    const reqResult = detectRequestsPerMonth(clause);
    if (reqResult.inferred) inferredFields.push("requestsPerMonth");
    if (reqResult.convertedFromDaily) convertedAnyDaily = true;

    const defaults = DEFAULT_TOKENS_BY_TASK[taskResult.taskType];
    const inputResult = detectTokens(clause, "input", defaults.input);
    if (inputResult.inferred) inferredFields.push("avgInputTokens");

    const outputResult = detectTokens(clause, "output", defaults.output);
    if (outputResult.inferred) inferredFields.push("avgOutputTokens");

    const prefixResult = detectShare(clause, [
      /(\d{1,3}(?:\.\d+)?)\s*%\s*(?:of\s+)?(?:repeated|shared|static|system(?:\s+prompt)?|prefix|cach\w*)/i,
      /(?:repeated|shared|static|system(?:\s+prompt)?|prefix|cach\w*)[^%\n]{0,30}?(\d{1,3}(?:\.\d+)?)\s*%/i,
    ]);
    if (prefixResult.inferred) inferredFields.push("repeatedPrefixShare");

    const batchResult = detectShare(clause, [
      /(\d{1,3}(?:\.\d+)?)\s*%\s*(?:can be\s+|is\s+)?(?:batch\w*|async|offline|non[- ]?urgent|24h|overnight|deferred)/i,
      /(?:batch\w*|async|offline|24h|overnight)[^%\n]{0,30}?(\d{1,3}(?:\.\d+)?)\s*%/i,
    ]);
    if (batchResult.inferred) inferredFields.push("batchableShare");

    return {
      id: `line-${index + 1}`,
      label: buildLabel(clause, modelResult.modelId, taskResult.taskType),
      currentModelId: modelResult.modelId,
      requestsPerMonth: reqResult.requests,
      avgInputTokens: inputResult.tokens,
      avgOutputTokens: outputResult.tokens,
      taskType: taskResult.taskType,
      qualityRequirement: qualityResult.quality,
      repeatedPrefixShare: prefixResult.share,
      batchableShare: batchResult.share,
      inferredFields,
    };
  });

  const dailyNote = convertedAnyDaily ? " Daily volumes were multiplied by 30." : "";
  const candidate = {
    lines,
    notes:
      `Parsed ${lines.length} line(s) locally. Review highlighted fields before relying on totals.${dailyNote}`.slice(
        0,
        300
      ),
  };

  const validated = validateIntakePayload(candidate);
  if (validated.success) {
    return validated.data;
  }

  return {
    lines: [
      {
        id: "line-1",
        label: "LLM Workload",
        currentModelId: "gpt-4o",
        requestsPerMonth: 50_000,
        avgInputTokens: 800,
        avgOutputTokens: 250,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0,
        batchableShare: 0,
        inferredFields: [
          "currentModelId",
          "requestsPerMonth",
          "avgInputTokens",
          "avgOutputTokens",
          "taskType",
          "qualityRequirement",
          "repeatedPrefixShare",
          "batchableShare",
        ],
      },
    ],
    notes: "Used safe default workload line — please edit values directly.",
  };
}
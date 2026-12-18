export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "groq";

export type TaskType =
  | "chat"
  | "classification_extraction"
  | "summarisation"
  | "code_generation"
  | "rag_qa"
  | "agentic_multistep";

export type QualityRequirement =
  | "frontier"
  | "good_enough"
  | "cheapest";

export type ModelTier = "flagship" | "mid" | "small";

export interface ModelSpec {
  id: string;
  name: string;
  provider: ProviderId;
  providerName: string;
  tier: ModelTier;
  /** USD per 1M input tokens */
  inputPer1M: number;
  /** USD per 1M output tokens */
  outputPer1M: number;
  /** USD per 1M cached input tokens (read). Null if caching not supported. */
  cacheReadPer1M: number | null;
  /** Multiplier for cache write cost (e.g. 1.25 for Anthropic, 1.0 if free/standard) */
  cacheWriteMultiplier: number;
  /** Discount fraction for 24h batch API (e.g. 0.5 means 50% off). 0 if unsupported. */
  batchDiscount: number;
  /** Which quality requirements this model satisfies per task */
  qualityScore: Record<TaskType, 1 | 2 | 3>; // 3 = frontier, 2 = good_enough, 1 = cheapest
  pricingUrl: string;
}

export const MODELS: ModelSpec[] = [
  // --- OpenAI ---
  {
    id: "gpt-4o",
    name: "GPT-4o",
    provider: "openai",
    providerName: "OpenAI",
    tier: "flagship",
    inputPer1M: 2.5,
    outputPer1M: 10.0,
    cacheReadPer1M: 1.25,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    qualityScore: {
      chat: 3,
      classification_extraction: 3,
      summarisation: 3,
      code_generation: 3,
      rag_qa: 3,
      agentic_multistep: 3,
    },
    pricingUrl: "https://openai.com/api/pricing/",
  },
  {
    id: "gpt-4.1-mini",
    name: "GPT-4.1 Mini",
    provider: "openai",
    providerName: "OpenAI",
    tier: "mid",
    inputPer1M: 0.4,
    outputPer1M: 1.6,
    cacheReadPer1M: 0.1,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    qualityScore: {
      chat: 2,
      classification_extraction: 3,
      summarisation: 3,
      code_generation: 2,
      rag_qa: 2,
      agentic_multistep: 2,
    },
    pricingUrl: "https://openai.com/api/pricing/",
  },
  {
    id: "gpt-4o-mini",
    name: "GPT-4o Mini",
    provider: "openai",
    providerName: "OpenAI",
    tier: "small",
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    cacheReadPer1M: 0.075,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    qualityScore: {
      chat: 1,
      classification_extraction: 2,
      summarisation: 2,
      code_generation: 1,
      rag_qa: 1,
      agentic_multistep: 1,
    },
    pricingUrl: "https://openai.com/api/pricing/",
  },

  // --- Anthropic ---
  {
    id: "claude-3-5-sonnet",
    name: "Claude 3.5 Sonnet",
    provider: "anthropic",
    providerName: "Anthropic",
    tier: "flagship",
    inputPer1M: 3.0,
    outputPer1M: 15.0,
    cacheReadPer1M: 0.3,
    cacheWriteMultiplier: 1.25,
    batchDiscount: 0.5,
    qualityScore: {
      chat: 3,
      classification_extraction: 3,
      summarisation: 3,
      code_generation: 3,
      rag_qa: 3,
      agentic_multistep: 3,
    },
    pricingUrl: "https://www.anthropic.com/pricing",
  },
  {
    id: "claude-3-5-haiku",
    name: "Claude 3.5 Haiku",
    provider: "anthropic",
    providerName: "Anthropic",
    tier: "mid",
    inputPer1M: 0.8,
    outputPer1M: 4.0,
    cacheReadPer1M: 0.08,
    cacheWriteMultiplier: 1.25,
    batchDiscount: 0.5,
    qualityScore: {
      chat: 2,
      classification_extraction: 3,
      summarisation: 2,
      code_generation: 2,
      rag_qa: 2,
      agentic_multistep: 2,
    },
    pricingUrl: "https://www.anthropic.com/pricing",
  },
  {
    id: "claude-3-haiku",
    name: "Claude 3 Haiku",
    provider: "anthropic",
    providerName: "Anthropic",
    tier: "small",
    inputPer1M: 0.25,
    outputPer1M: 1.25,
    cacheReadPer1M: 0.03,
    cacheWriteMultiplier: 1.25,
    batchDiscount: 0.5,
    qualityScore: {
      chat: 1,
      classification_extraction: 2,
      summarisation: 2,
      code_generation: 1,
      rag_qa: 1,
      agentic_multistep: 1,
    },
    pricingUrl: "https://www.anthropic.com/pricing",
  },

  // --- Google Gemini ---
  {
    id: "gemini-2.5-pro",
    name: "Gemini 2.5 Pro",
    provider: "google",
    providerName: "Google",
    tier: "flagship",
    inputPer1M: 1.25,
    outputPer1M: 10.0,
    cacheReadPer1M: 0.3125,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    qualityScore: {
      chat: 3,
      classification_extraction: 3,
      summarisation: 3,
      code_generation: 3,
      rag_qa: 3,
      agentic_multistep: 3,
    },
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },
  {
    id: "gemini-2.5-flash",
    name: "Gemini 2.5 Flash",
    provider: "google",
    providerName: "Google",
    tier: "mid",
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    cacheReadPer1M: 0.0375,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    qualityScore: {
      chat: 2,
      classification_extraction: 3,
      summarisation: 3,
      code_generation: 2,
      rag_qa: 2,
      agentic_multistep: 2,
    },
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },
  {
    id: "gemini-2.0-flash-lite",
    name: "Gemini 2.0 Flash-Lite",
    provider: "google",
    providerName: "Google",
    tier: "small",
    inputPer1M: 0.075,
    outputPer1M: 0.3,
    cacheReadPer1M: null,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    qualityScore: {
      chat: 1,
      classification_extraction: 2,
      summarisation: 2,
      code_generation: 1,
      rag_qa: 1,
      agentic_multistep: 1,
    },
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },

  // --- Mistral ---
  {
    id: "mistral-large",
    name: "Mistral Large",
    provider: "mistral",
    providerName: "Mistral",
    tier: "flagship",
    inputPer1M: 2.0,
    outputPer1M: 6.0,
    cacheReadPer1M: null,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    qualityScore: {
      chat: 3,
      classification_extraction: 3,
      summarisation: 3,
      code_generation: 2,
      rag_qa: 3,
      agentic_multistep: 2,
    },
    pricingUrl: "https://mistral.ai/pricing/",
  },
  {
    id: "mistral-small",
    name: "Mistral Small",
    provider: "mistral",
    providerName: "Mistral",
    tier: "mid",
    inputPer1M: 0.1,
    outputPer1M: 0.3,
    cacheReadPer1M: null,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    qualityScore: {
      chat: 2,
      classification_extraction: 2,
      summarisation: 2,
      code_generation: 1,
      rag_qa: 2,
      agentic_multistep: 1,
    },
    pricingUrl: "https://mistral.ai/pricing/",
  },
  {
    id: "ministral-8b",
    name: "Ministral 8B",
    provider: "mistral",
    providerName: "Mistral",
    tier: "small",
    inputPer1M: 0.1,
    outputPer1M: 0.1,
    cacheReadPer1M: null,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    qualityScore: {
      chat: 1,
      classification_extraction: 2,
      summarisation: 1,
      code_generation: 1,
      rag_qa: 1,
      agentic_multistep: 1,
    },
    pricingUrl: "https://mistral.ai/pricing/",
  },

  // --- DeepSeek ---
  {
    id: "deepseek-r1",
    name: "DeepSeek Reasoner (R1)",
    provider: "deepseek",
    providerName: "DeepSeek",
    tier: "flagship",
    inputPer1M: 0.55,
    outputPer1M: 2.19,
    cacheReadPer1M: 0.14,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0,
    qualityScore: {
      chat: 3,
      classification_extraction: 3,
      summarisation: 3,
      code_generation: 3,
      rag_qa: 3,
      agentic_multistep: 3,
    },
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
  },
  {
    id: "deepseek-chat",
    name: "DeepSeek Chat (V3)",
    provider: "deepseek",
    providerName: "DeepSeek",
    tier: "mid",
    inputPer1M: 0.27,
    outputPer1M: 1.1,
    cacheReadPer1M: 0.07,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0,
    qualityScore: {
      chat: 2,
      classification_extraction: 3,
      summarisation: 3,
      code_generation: 2,
      rag_qa: 2,
      agentic_multistep: 2,
    },
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
  },
  {
    id: "deepseek-chat-offpeak",
    name: "DeepSeek V3 (Off-Peak)",
    provider: "deepseek",
    providerName: "DeepSeek",
    tier: "small",
    inputPer1M: 0.135,
    outputPer1M: 0.55,
    cacheReadPer1M: 0.035,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0,
    qualityScore: {
      chat: 1,
      classification_extraction: 2,
      summarisation: 2,
      code_generation: 1,
      rag_qa: 1,
      agentic_multistep: 1,
    },
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
  },

  // --- Groq (Hosted Open-Weight Llama) ---
  {
    id: "llama-3.3-70b-groq",
    name: "Llama 3.3 70B (Groq)",
    provider: "groq",
    providerName: "Groq (Llama)",
    tier: "flagship",
    inputPer1M: 0.59,
    outputPer1M: 0.79,
    cacheReadPer1M: null,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    qualityScore: {
      chat: 2,
      classification_extraction: 3,
      summarisation: 3,
      code_generation: 2,
      rag_qa: 2,
      agentic_multistep: 2,
    },
    pricingUrl: "https://groq.com/pricing/",
  },
  {
    id: "llama-4-scout-groq",
    name: "Llama 4 Scout 17B (Groq)",
    provider: "groq",
    providerName: "Groq (Llama)",
    tier: "mid",
    inputPer1M: 0.11,
    outputPer1M: 0.34,
    cacheReadPer1M: null,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    qualityScore: {
      chat: 2,
      classification_extraction: 2,
      summarisation: 2,
      code_generation: 1,
      rag_qa: 2,
      agentic_multistep: 1,
    },
    pricingUrl: "https://groq.com/pricing/",
  },
  {
    id: "llama-3.1-8b-groq",
    name: "Llama 3.1 8B Instant (Groq)",
    provider: "groq",
    providerName: "Groq (Llama)",
    tier: "small",
    inputPer1M: 0.05,
    outputPer1M: 0.08,
    cacheReadPer1M: null,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    qualityScore: {
      chat: 1,
      classification_extraction: 2,
      summarisation: 1,
      code_generation: 1,
      rag_qa: 1,
      agentic_multistep: 1,
    },
    pricingUrl: "https://groq.com/pricing/",
  },
];

export function getModelById(id: string): ModelSpec | undefined {
  return MODELS.find((m) => m.id === id);
}
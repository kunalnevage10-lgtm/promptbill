"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  DollarSign,
  Info,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  TrendingDown,
} from "lucide-react";
import { z } from "zod";
import { OptimizationReport, optimizeWorkload } from "../lib/costEngine";
import { MODELS, ModelSpec, QualityRequirement, TaskType } from "../lib/models";
import { ValidatedWorkloadLine, workloadLineSchema } from "../lib/schema";
import OptimizationCharts from "./OptimizationCharts";
import SaveReportCard from "./SaveReportCard";
const STORAGE_KEY = "promptbill_workload_lines_v1";

const storedLinesSchema = z.array(workloadLineSchema).max(20);

const TASK_OPTIONS: Array<{ value: TaskType; label: string }> = [
  { value: "chat", label: "Chat / Support" },
  { value: "classification_extraction", label: "Classification / Extraction" },
  { value: "summarisation", label: "Summarisation" },
  { value: "code_generation", label: "Code Generation" },
  { value: "rag_qa", label: "RAG QA" },
  { value: "agentic_multistep", label: "Agentic Multi-Step" },
];

const QUALITY_OPTIONS: Array<{ value: QualityRequirement; label: string }> = [
  { value: "frontier", label: "Frontier (Strict)" },
  { value: "good_enough", label: "Good Enough (Balanced)" },
  { value: "cheapest", label: "Cheapest (Budget)" },
];

const DEFAULT_LINES: ValidatedWorkloadLine[] = [
  {
    id: "sample-support-chat",
    label: "Customer Support Chat",
    currentModelId: "gpt-4o",
    requestsPerMonth: 120_000,
    avgInputTokens: 1_200,
    avgOutputTokens: 300,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.6,
    batchableShare: 0,
  },
  {
    id: "sample-ticket-triage",
    label: "Ticket Tagging & Triage",
    currentModelId: "claude-3-5-sonnet",
    requestsPerMonth: 300_000,
    avgInputTokens: 500,
    avgOutputTokens: 60,
    taskType: "classification_extraction",
    qualityRequirement: "cheapest",
    repeatedPrefixShare: 0.4,
    batchableShare: 0.5,
  },
];

const INTAKE_PRESETS: Array<{ title: string; text: string }> = [
  {
    title: "Support + Triage",
    text: "200k support chats/month on GPT-4o, 1000 input tokens, 250 output tokens, 65% repeated system prompt\n400k ticket classification calls/month on Claude 3.5 Sonnet, 400 input tokens, 40 output tokens, cheapest quality, 50% batchable",
  },
  {
    title: "RAG + Summaries",
    text: "80k internal docs RAG QA requests/month on Gemini 2.5 Pro, 2500 input tokens, 350 output tokens, 55% shared prefix\n60k meeting notes summaries/month on GPT-4o, 2200 input tokens, 300 output tokens, 80% async batchable",
  },
  {
    title: "High-Scale Coding",
    text: "10k PR review and coding requests/day on Claude 3.5 Sonnet, 2000 input tokens, 650 output tokens, frontier quality, 40% repeated context",
  },
];

interface DailyUsageInfo {
  date: string;
  calls: number;
  maxCalls: number;
  estimatedUsd: number;
  maxUsd: number;
}

interface IntakeBannerState {
  kind: "ai" | "fallback" | "error";
  title: string;
  detail: string;
  notes?: string;
  dailyUsage?: DailyUsageInfo;
}

let cachedLines: ValidatedWorkloadLine[] | null = null;
const storeListeners = new Set<() => void>();

function emitStoreChange() {
  for (const listener of storeListeners) {
    listener();
  }
}

function readLinesFromStorage(): ValidatedWorkloadLine[] {
  if (typeof window === "undefined") return DEFAULT_LINES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LINES;
    const parsed: unknown = JSON.parse(raw);
    const validated = storedLinesSchema.safeParse(parsed);
    return validated.success ? validated.data : DEFAULT_LINES;
  } catch {
    return DEFAULT_LINES;
  }
}

function getClientSnapshot(): ValidatedWorkloadLine[] {
  if (cachedLines === null) {
    cachedLines = readLinesFromStorage();
  }
  return cachedLines;
}

function getServerSnapshot(): ValidatedWorkloadLine[] {
  return DEFAULT_LINES;
}

function subscribeLines(listener: () => void): () => void {
  storeListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      cachedLines = readLinesFromStorage();
      emitStoreChange();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    storeListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function setStoredLines(next: ValidatedWorkloadLine[]) {
  cachedLines = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private-browsing write errors; in-memory state stays intact.
  }
  emitStoreChange();
}

function clearInferredField(
  inferred: string[] | undefined,
  field: string
): string[] | undefined {
  if (!inferred || inferred.length === 0) return inferred;
  const next = inferred.filter((item) => item !== field);
  return next.length > 0 ? next : undefined;
}

function formatUsd(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const decimals = Math.abs(safe) >= 1000 ? 0 : 2;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

function createBlankLine(): ValidatedWorkloadLine {
  return {
    id: `line-${crypto.randomUUID().slice(0, 8)}`,
    label: "New Workload Line",
    currentModelId: "gpt-4o",
    requestsPerMonth: 50_000,
    avgInputTokens: 800,
    avgOutputTokens: 250,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0,
    batchableShare: 0,
  };
}

function groupModelsByProvider(models: ModelSpec[]) {
  const grouped = new Map<string, { providerName: string; models: ModelSpec[] }>();
  for (const model of models) {
    const existing = grouped.get(model.provider);
    if (existing) {
      existing.models.push(model);
    } else {
      grouped.set(model.provider, {
        providerName: model.providerName,
        models: [model],
      });
    }
  }
  return Array.from(grouped.entries()).map(([provider, group]) => ({
    provider,
    providerName: group.providerName,
    models: group.models,
  }));
}

function InferredTag({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <span className="ml-1.5 inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
      Inferred
    </span>
  );
}

export default function PromptBillApp() {
  const lines = useSyncExternalStore(
    subscribeLines,
    getClientSnapshot,
    getServerSnapshot
  );

  const [intakeText, setIntakeText] = useState("");
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [isParsing, setIsParsing] = useState(false);
  const [banner, setBanner] = useState<IntakeBannerState | null>(null);

  const modelGroups = useMemo(() => groupModelsByProvider(MODELS), []);

  const report: OptimizationReport | null = useMemo(() => {
    if (lines.length === 0) return null;
    return optimizeWorkload(lines);
  }, [lines]);

  const lineResultById = useMemo(() => {
    const map = new Map<string, OptimizationReport["lines"][number]>();
    if (report) {
      for (const item of report.lines) {
        map.set(item.lineId, item);
      }
    }
    return map;
  }, [report]);

  const savingsPct = useMemo(() => {
    if (!report || report.currentMonthlySpend <= 0) return 0;
    return Math.max(
      0,
      Math.min(100, (report.totalMonthlySavings / report.currentMonthlySpend) * 100)
    );
  }, [report]);

  function updateLine(
    lineId: string,
    patch: Partial<ValidatedWorkloadLine>,
    clearedField?: string
  ) {
    const next = lines.map((line) => {
      if (line.id !== lineId) return line;
      return {
        ...line,
        ...patch,
        inferredFields: clearedField
          ? clearInferredField(line.inferredFields, clearedField)
          : line.inferredFields,
      };
    });
    setStoredLines(next);
  }

  function handleNumericChange(
    lineId: string,
    field: "requestsPerMonth" | "avgInputTokens" | "avgOutputTokens",
    rawValue: string,
    max: number
  ) {
    const num = Number(rawValue);
    if (!Number.isFinite(num)) return;
    const clamped = Math.max(1, Math.min(max, Math.round(num)));
    updateLine(lineId, { [field]: clamped }, field);
  }

  function handleShareChange(
    lineId: string,
    field: "repeatedPrefixShare" | "batchableShare",
    rawPercent: string
  ) {
    const pct = Number(rawPercent);
    if (!Number.isFinite(pct)) return;
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    updateLine(lineId, { [field]: Number((clamped / 100).toFixed(2)) }, field);
  }

  function handleAddLine() {
    if (lines.length >= 20) return;
    setStoredLines([...lines, createBlankLine()]);
  }

  function handleDuplicateLine(source: ValidatedWorkloadLine) {
    if (lines.length >= 20) return;
    const copy: ValidatedWorkloadLine = {
      ...source,
      id: `line-${crypto.randomUUID().slice(0, 8)}`,
      label: `${source.label} (copy)`.slice(0, 80),
      inferredFields: source.inferredFields ? [...source.inferredFields] : undefined,
    };
    setStoredLines([...lines, copy]);
  }

  function handleDeleteLine(lineId: string) {
    setStoredLines(lines.filter((line) => line.id !== lineId));
  }

  function handleResetSample() {
    setStoredLines(DEFAULT_LINES);
    setBanner(null);
  }

  async function handleParseIntake() {
    const trimmed = intakeText.trim();
    if (!trimmed) {
      setBanner({
        kind: "error",
        title: "Add a workload description first",
        detail: "Try one of the example buttons above or paste a line describing your LLM traffic.",
      });
      return;
    }

    setIsParsing(true);
    setBanner(null);

    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });

      const data = (await response.json()) as {
        error?: string;
        lines?: unknown;
        notes?: string;
        mode?: "ai" | "fallback";
        provider?: string;
        fallbackReason?: string;
        dailyUsage?: DailyUsageInfo;
      };

      if (!response.ok) {
        setBanner({
          kind: "error",
          title: "Could not parse workload",
          detail: data.error || `Request failed with HTTP ${response.status}.`,
        });
        return;
      }

      const validated = storedLinesSchema.safeParse(data.lines);
      if (!validated.success || validated.data.length === 0) {
        setBanner({
          kind: "error",
          title: "Invalid intake response",
          detail: "The server returned unexpected line data. Please edit lines manually below.",
        });
        return;
      }

      const nextLines = replaceExisting
        ? validated.data
        : [...lines, ...validated.data].slice(0, 20);
      setStoredLines(nextLines);

      if (data.mode === "ai") {
        setBanner({
          kind: "ai",
          title: `Parsed ${validated.data.length} line(s) via ${data.provider ?? "AI"}`,
          detail: "Review any fields tagged Inferred before sharing totals.",
          notes: data.notes,
          dailyUsage: data.dailyUsage,
        });
      } else {
        setBanner({
          kind: "fallback",
          title: `Parsed ${validated.data.length} line(s) with local fallback parser`,
          detail:
            data.fallbackReason ||
            "No live LLM API key configured. Check any fields tagged Inferred.",
          notes: data.notes,
          dailyUsage: data.dailyUsage,
        });
      }
    } catch {
      setBanner({
        kind: "error",
        title: "Network error",
        detail: "Could not reach /api/intake. Make sure the Next.js dev server is running.",
      });
    } finally {
      setIsParsing(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
                <Layers className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                  PromptBill
                </h1>
                <p className="text-xs text-slate-500">
                  Deterministic LLM cost optimizer — downgrade, routing, caching, batch, and committed capacity
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
              {MODELS.length} models · 6 providers · saved locally
            </span>
            <button
              type="button"
              onClick={handleResetSample}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Sample
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Live KPI Summary */}
        <section aria-label="Monthly Cost Summary" className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Current Monthly Spend</span>
                <DollarSign className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
                {report ? formatUsd(report.currentMonthlySpend) : "$0.00"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {lines.length} active workload line(s)
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium text-slate-500">
                Optimized (API Levers)
              </div>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
                {report ? formatUsd(report.optimizedMonthlySpend) : "$0.00"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {report
                  ? `Saves ${formatUsd(report.monthlySavingsBeforeMeterline)}/mo before Meterline`
                  : "Add a workload line to calculate"}
              </p>
            </div>

            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 shadow-sm">
              <div className="text-xs font-medium text-indigo-700">
                With Meterline (−20%)
              </div>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-indigo-950">
                {report ? formatUsd(report.meterlineMonthlySpend) : "$0.00"}
              </p>
              <p className="mt-1 text-xs text-indigo-700/80">
                Flat committed-capacity discount on post-batch spend
              </p>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs font-medium text-emerald-800">
                <span>Total Monthly Savings</span>
                <TrendingDown className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <p className="text-2xl font-semibold tabular-nums text-emerald-900">
                  {report ? formatUsd(report.totalMonthlySavings) : "$0.00"}
                </p>
                {report && report.currentMonthlySpend > 0 && (
                  <span className="rounded-full bg-emerald-200/70 px-2 py-0.5 text-xs font-semibold text-emerald-900">
                    −{savingsPct.toFixed(1)}%
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-emerald-800/80">
                {report ? `${formatUsd(report.annualSavings)} / year projected` : "$0 / year"}
              </p>
            </div>
          </div>

          {/* Waterfall Totals Preview Strip */}
          {report && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
              <span className="font-semibold text-slate-700">Waterfall savings:</span>
              <span className="text-slate-600">
                Downgrade:{" "}
                <strong className="tabular-nums text-slate-900">
                  {formatUsd(report.leverTotals.downgrade)}
                </strong>
              </span>
              <span className="text-slate-600">
                Routing:{" "}
                <strong className="tabular-nums text-slate-900">
                  {formatUsd(report.leverTotals.routing)}
                </strong>
              </span>
              <span className="text-slate-600">
                Caching:{" "}
                <strong className="tabular-nums text-slate-900">
                  {formatUsd(report.leverTotals.caching)}
                </strong>
              </span>
              <span className="text-slate-600">
                Batch:{" "}
                <strong className="tabular-nums text-slate-900">
                  {formatUsd(report.leverTotals.batch)}
                </strong>
              </span>
              <span className="text-indigo-700">
                Meterline 20%:{" "}
                <strong className="tabular-nums">
                  {formatUsd(report.leverTotals.committedCapacity)}
                </strong>
              </span>
            </div>
          )}

          {report?.showMeterlineCta && (
            <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs text-indigo-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <p>
                Monthly savings exceed <strong>$1,000</strong>. Before committing to a model downgrade, validate quality on a 50–100 prompt task-specific eval set.
              </p>
            </div>
          )}

          {report?.isAlreadyEfficient && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <p>
                This workload is already lean (under <strong>$50/mo</strong> in modeled savings). Small tweaks likely matter less than prompt length and eval quality.
              </p>
            </div>
          )}
        </section>

        {/* Plain-English AI Intake */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                Describe your LLM workload in plain English
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Put one workload per line (or separate with semicolons). Uses Gemini/OpenAI when configured, or falls back to local deterministic parsing.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {INTAKE_PRESETS.map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  onClick={() => setIntakeText(preset.text)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  {preset.title}
                </button>
              ))}
            </div>
          </div>

          <textarea
            value={intakeText}
            onChange={(e) => setIntakeText(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Example: 200k support chats/month on GPT-4o, 1000 input tokens, 250 output tokens, 60% shared system prompt"
            className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />

          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={replaceExisting}
                onChange={(e) => setReplaceExisting(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Replace existing workload lines
            </label>

            <div className="flex items-center gap-3">
              <span className="text-[11px] text-slate-400">
                {intakeText.length}/2000
              </span>
              <button
                type="button"
                onClick={handleParseIntake}
                disabled={isParsing}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isParsing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Parsing...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Parse Workload
                  </>
                )}
              </button>
            </div>
          </div>

          {banner && (
            <div
              className={`mt-4 flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${
                banner.kind === "ai"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : banner.kind === "fallback"
                  ? "border-amber-200 bg-amber-50 text-amber-900"
                  : "border-rose-200 bg-rose-50 text-rose-900"
              }`}
            >
              {banner.kind === "ai" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertTriangle
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    banner.kind === "fallback" ? "text-amber-600" : "text-rose-600"
                  }`}
                />
              )}
              <div className="space-y-1">
                <p className="font-semibold">{banner.title}</p>
                <p>{banner.detail}</p>
                {banner.notes && <p className="opacity-85">{banner.notes}</p>}
                {banner.dailyUsage && (
                  <p className="opacity-75">
                    Daily AI quota: {banner.dailyUsage.calls}/{banner.dailyUsage.maxCalls} calls (${banner.dailyUsage.estimatedUsd.toFixed(3)} / ${banner.dailyUsage.maxUsd.toFixed(2)})
                  </p>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Manual Workload Editor */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Workload Lines ({lines.length})
              </h2>
              <p className="text-xs text-slate-500">
                All edits save automatically to browser storage. Amber tags clear as soon as you edit that field.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddLine}
              disabled={lines.length >= 20}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Line
            </button>
          </div>

          {lines.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">
                No workload lines yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Describe your usage above, add a blank line, or reload the sample data.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={handleAddLine}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Line
                </button>
                <button
                  type="button"
                  onClick={handleResetSample}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Load Sample
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {lines.map((line, index) => {
                const inferredSet = new Set(line.inferredFields ?? []);
                const lineResult = lineResultById.get(line.id);

                return (
                  <article
                    key={line.id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-200 text-xs font-semibold text-slate-700">
                          {index + 1}
                        </span>
                        <input
                          type="text"
                          value={line.label}
                          maxLength={80}
                          aria-label={`Workload ${index + 1} label`}
                          onChange={(e) =>
                            updateLine(line.id, { label: e.target.value }, "label")
                          }
                          className="w-full max-w-md rounded-md border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-slate-900 focus:border-indigo-400 focus:bg-white focus:outline-none"
                        />
                        <InferredTag active={inferredSet.has("label")} />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDuplicateLine(line)}
                          title="Duplicate line"
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 transition hover:bg-slate-100"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Duplicate</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLine(line.id)}
                          title="Delete line"
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-rose-600 transition hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Delete</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
                      {/* Model */}
                      <div className="sm:col-span-2">
                        <label className="mb-1 flex items-center text-xs font-medium text-slate-700">
                          Current Model
                          <InferredTag active={inferredSet.has("currentModelId")} />
                        </label>
                        <select
                          value={line.currentModelId}
                          onChange={(e) =>
                            updateLine(
                              line.id,
                              { currentModelId: e.target.value },
                              "currentModelId"
                            )
                          }
                          className={`w-full rounded-lg border px-2.5 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none ${
                            inferredSet.has("currentModelId")
                              ? "border-amber-300 bg-amber-50/40"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {modelGroups.map((group) => (
                            <optgroup key={group.provider} label={group.providerName}>
                              {group.models.map((model) => (
                                <option key={model.id} value={model.id}>
                                  {model.name} (${model.inputPer1M} in / ${model.outputPer1M} out per 1M)
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </div>

                      {/* Task Type */}
                      <div>
                        <label className="mb-1 flex items-center text-xs font-medium text-slate-700">
                          Task Type
                          <InferredTag active={inferredSet.has("taskType")} />
                        </label>
                        <select
                          value={line.taskType}
                          onChange={(e) =>
                            updateLine(
                              line.id,
                              { taskType: e.target.value as TaskType },
                              "taskType"
                            )
                          }
                          className={`w-full rounded-lg border px-2.5 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none ${
                            inferredSet.has("taskType")
                              ? "border-amber-300 bg-amber-50/40"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {TASK_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Quality Requirement */}
                      <div>
                        <label className="mb-1 flex items-center text-xs font-medium text-slate-700">
                          Quality Requirement
                          <InferredTag active={inferredSet.has("qualityRequirement")} />
                        </label>
                        <select
                          value={line.qualityRequirement}
                          onChange={(e) =>
                            updateLine(
                              line.id,
                              {
                                qualityRequirement: e.target.value as QualityRequirement,
                              },
                              "qualityRequirement"
                            )
                          }
                          className={`w-full rounded-lg border px-2.5 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none ${
                            inferredSet.has("qualityRequirement")
                              ? "border-amber-300 bg-amber-50/40"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {QUALITY_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Requests / Month */}
                      <div>
                        <label className="mb-1 flex items-center text-xs font-medium text-slate-700">
                          Requests / Month
                          <InferredTag active={inferredSet.has("requestsPerMonth")} />
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={1_000_000_000}
                          value={line.requestsPerMonth}
                          onChange={(e) =>
                            handleNumericChange(
                              line.id,
                              "requestsPerMonth",
                              e.target.value,
                              1_000_000_000
                            )
                          }
                          className={`w-full rounded-lg border px-2.5 py-2 text-xs tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none ${
                            inferredSet.has("requestsPerMonth")
                              ? "border-amber-300 bg-amber-50/40"
                              : "border-slate-300 bg-white"
                          }`}
                        />
                      </div>

                      {/* Avg Input Tokens */}
                      <div>
                        <label className="mb-1 flex items-center text-xs font-medium text-slate-700">
                          Avg Input Tokens
                          <InferredTag active={inferredSet.has("avgInputTokens")} />
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={1_000_000}
                          value={line.avgInputTokens}
                          onChange={(e) =>
                            handleNumericChange(
                              line.id,
                              "avgInputTokens",
                              e.target.value,
                              1_000_000
                            )
                          }
                          className={`w-full rounded-lg border px-2.5 py-2 text-xs tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none ${
                            inferredSet.has("avgInputTokens")
                              ? "border-amber-300 bg-amber-50/40"
                              : "border-slate-300 bg-white"
                          }`}
                        />
                      </div>

                      {/* Avg Output Tokens */}
                      <div>
                        <label className="mb-1 flex items-center text-xs font-medium text-slate-700">
                          Avg Output Tokens
                          <InferredTag active={inferredSet.has("avgOutputTokens")} />
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={1_000_000}
                          value={line.avgOutputTokens}
                          onChange={(e) =>
                            handleNumericChange(
                              line.id,
                              "avgOutputTokens",
                              e.target.value,
                              1_000_000
                            )
                          }
                          className={`w-full rounded-lg border px-2.5 py-2 text-xs tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none ${
                            inferredSet.has("avgOutputTokens")
                              ? "border-amber-300 bg-amber-50/40"
                              : "border-slate-300 bg-white"
                          }`}
                        />
                      </div>

                      {/* Sliders column */}
                      <div className="space-y-3">
                        <div>
                          <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-700">
                            <span className="flex items-center">
                              Shared Prefix
                              <InferredTag active={inferredSet.has("repeatedPrefixShare")} />
                            </span>
                            <span className="tabular-nums text-slate-900">
                              {Math.round(line.repeatedPrefixShare * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={Math.round(line.repeatedPrefixShare * 100)}
                            onChange={(e) =>
                              handleShareChange(
                                line.id,
                                "repeatedPrefixShare",
                                e.target.value
                              )
                            }
                            className="w-full accent-indigo-600"
                          />
                        </div>

                        <div>
                          <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-700">
                            <span className="flex items-center">
                              Batchable (24h)
                              <InferredTag active={inferredSet.has("batchableShare")} />
                            </span>
                            <span className="tabular-nums text-slate-900">
                              {Math.round(line.batchableShare * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={Math.round(line.batchableShare * 100)}
                            onChange={(e) =>
                              handleShareChange(
                                line.id,
                                "batchableShare",
                                e.target.value
                              )
                            }
                            className="w-full accent-indigo-600"
                          />
                        </div>
                      </div>
                    </div>

                    {lineResult && (
                      <div className="flex flex-col gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-0.5">
                          <p className="text-slate-700">
                            <span className="font-medium">
                              {lineResult.currentModel.name}
                            </span>{" "}
                            →{" "}
                            <span className="font-semibold text-indigo-700">
                              {lineResult.recommendedModel.name}
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {lineResult.reason}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 tabular-nums">
                          <span className="text-slate-600">
                            Now: <strong>{formatUsd(lineResult.currentMonthlyCost)}</strong>
                          </span>
                          <span className="text-slate-600">
                            Opt: <strong>{formatUsd(lineResult.optimizedMonthlyCost)}</strong>
                          </span>
                          <span className="text-indigo-700">
                            Meterline:{" "}
                            <strong>{formatUsd(lineResult.meterlineMonthlyCost)}</strong>
                          </span>
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
                            Save {formatUsd(lineResult.totalMonthlySavings)}/mo
                          </span>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {report && <OptimizationCharts report={report} lines={lines} />}
        {report && <SaveReportCard report={report} lines={lines} />}
        <footer className="border-t border-slate-200 pt-4 text-[11px] text-slate-500">
  Pricing snapshot mirrors <code>src/lib/models.ts</code> (verify live provider pages in <code>PRICING_SOURCES.md</code> before budget decisions). Quality tiers are heuristic estimates documented in <code>MODEL_TIERS.md</code>.
</footer>
      </main>
    </div>
  );
}
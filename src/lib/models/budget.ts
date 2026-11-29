/**
 * Cost-budget guardrails in micro-CNY. P1 implements configuration and pure
 * decision logic; reservation/reconciliation belongs to the P4 Usage Ledger
 * integration and is deliberately not simulated here.
 */
export interface BudgetPolicy {
  taskMicros: number | null;
  userDailyMicros: number | null;
  userMonthlyMicros: number | null;
  globalMicros: number | null;
}

export type BudgetScope = "task" | "userDaily" | "userMonthly" | "global";

export interface BudgetUsage {
  taskUsedMicros?: number;
  userDailyUsedMicros?: number;
  userMonthlyUsedMicros?: number;
  globalUsedMicros?: number;
}

export interface BudgetDecision {
  allowed: boolean;
  estimatedMicros: number;
  remainingMicros: Record<BudgetScope, number | null>;
  blockedBy: BudgetScope | null;
}

const MICROS_PER_CNY = 1_000_000;

function parseCnyLimit(value: string | undefined): number | null {
  if (!value?.trim()) return null;
  const cny = Number(value);
  if (!Number.isFinite(cny) || cny < 0) return null;
  return Math.round(cny * MICROS_PER_CNY);
}

export function resolveBudgetPolicy(env: NodeJS.ProcessEnv = process.env): BudgetPolicy {
  return {
    taskMicros: parseCnyLimit(env.MODEL_BUDGET_TASK_CNY),
    userDailyMicros: parseCnyLimit(env.MODEL_BUDGET_USER_DAILY_CNY),
    userMonthlyMicros: parseCnyLimit(env.MODEL_BUDGET_USER_MONTHLY_CNY),
    globalMicros: parseCnyLimit(env.MODEL_BUDGET_GLOBAL_CNY),
  };
}

export function checkBudget(input: {
  policy: BudgetPolicy;
  estimatedMicros: number;
  usage?: BudgetUsage;
}): BudgetDecision {
  const used = input.usage ?? {};
  const remainingMicros: Record<BudgetScope, number | null> = {
    task: input.policy.taskMicros === null
      ? null
      : Math.max(0, input.policy.taskMicros - (used.taskUsedMicros ?? 0)),
    userDaily: input.policy.userDailyMicros === null
      ? null
      : Math.max(0, input.policy.userDailyMicros - (used.userDailyUsedMicros ?? 0)),
    userMonthly: input.policy.userMonthlyMicros === null
      ? null
      : Math.max(0, input.policy.userMonthlyMicros - (used.userMonthlyUsedMicros ?? 0)),
    global: input.policy.globalMicros === null
      ? null
      : Math.max(0, input.policy.globalMicros - (used.globalUsedMicros ?? 0)),
  };

  for (const scope of ["task", "userDaily", "userMonthly", "global"] as const) {
    const remaining = remainingMicros[scope];
    if (remaining !== null && input.estimatedMicros > remaining) {
      return {
        allowed: false,
        estimatedMicros: input.estimatedMicros,
        remainingMicros,
        blockedBy: scope,
      };
    }
  }
  return {
    allowed: true,
    estimatedMicros: input.estimatedMicros,
    remainingMicros,
    blockedBy: null,
  };
}

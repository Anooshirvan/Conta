import { CREDIT_WEIGHTS, type CreditActionType, type UsageEvent, type UsageSummary } from '../finance/types.js';

const STORAGE_KEY = 'conta_usage_events';

function generateId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function getSessionId(): string {
  let sid = sessionStorage.getItem('conta_session_id');
  if (!sid) {
    sid = generateId();
    sessionStorage.setItem('conta_session_id', sid);
  }
  return sid;
}

export function trackUsage(
  action: CreditActionType,
  context: {
    projectId: string;
    userId?: string;
    stepNumber?: number;
    businessModel?: string;
    tokensUsed?: number;
    modelUsed?: string;
    durationMs?: number;
    success?: boolean;
    errorType?: string;
    metadata?: Record<string, unknown>;
  }
): UsageEvent {
  const event: UsageEvent = {
    id: generateId(),
    sessionId: getSessionId(),
    userId: context.userId,
    projectId: context.projectId,
    action,
    creditsConsumed: CREDIT_WEIGHTS[action],
    tokensUsed: context.tokensUsed,
    modelUsed: context.modelUsed,
    stepNumber: context.stepNumber,
    businessModel: context.businessModel,
    durationMs: context.durationMs,
    success: context.success ?? true,
    errorType: context.errorType,
    timestamp: new Date().toISOString(),
    metadata: context.metadata,
  };

  try {
    const existing: UsageEvent[] = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    existing.push(event);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing.slice(-10000)));
  } catch (e) {
    console.warn('Usage tracking write failed:', e);
  }

  return event;
}

export function getAllUsageEvents(): UsageEvent[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
  } catch {
    return [];
  }
}

export function getUsageSummary(
  options: { periodStart?: string; periodEnd?: string; projectId?: string; userId?: string } = {}
): UsageSummary {
  let events = getAllUsageEvents();
  if (options.periodStart) events = events.filter((e) => e.timestamp >= options.periodStart!);
  if (options.periodEnd) events = events.filter((e) => e.timestamp <= options.periodEnd!);
  if (options.projectId) events = events.filter((e) => e.projectId === options.projectId);
  if (options.userId) events = events.filter((e) => e.userId === options.userId);

  const breakdown = {} as UsageSummary['eventBreakdown'];
  for (const event of events) {
    if (!breakdown[event.action]) {
      breakdown[event.action] = { count: 0, creditsConsumed: 0, tokensUsed: 0 };
    }
    breakdown[event.action].count += 1;
    breakdown[event.action].creditsConsumed += event.creditsConsumed;
    breakdown[event.action].tokensUsed += event.tokensUsed ?? 0;
  }

  const mostExpensive = (Object.entries(breakdown) as [CreditActionType, { creditsConsumed: number }][])
    .sort((a, b) => b[1].creditsConsumed - a[1].creditsConsumed)[0]?.[0] ?? 'engine_run';

  return {
    userId: options.userId,
    projectId: options.projectId,
    periodStart: options.periodStart ?? events[0]?.timestamp ?? new Date().toISOString(),
    periodEnd: options.periodEnd ?? new Date().toISOString(),
    totalCreditsConsumed: events.reduce((s, e) => s + e.creditsConsumed, 0),
    totalTokensUsed: events.reduce((s, e) => s + (e.tokensUsed ?? 0), 0),
    eventBreakdown: breakdown,
    mostExpensiveAction: mostExpensive,
    sessionsCount: new Set(events.map((e) => e.sessionId)).size,
    projectsCount: new Set(events.map((e) => e.projectId)).size,
  };
}

export function exportUsageAsJSON(): string {
  return JSON.stringify(getAllUsageEvents(), null, 2);
}

export function exportUsageAsCSV(): string {
  const events = getAllUsageEvents();
  if (events.length === 0) return '';
  const headers = Object.keys(events[0]).join(',');
  const rows = events.map((e) =>
    Object.values(e)
      .map((v) => (typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '')))
      .join(',')
  );
  return [headers, ...rows].join('\n');
}

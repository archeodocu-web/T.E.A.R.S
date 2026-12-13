import { SYSTEM_ID } from "./config.mjs";

const activeReservations = new Set();

/**
 * T.E.A.R.S. table-rule limit for defensive parries in one Foundry combat round.
 * The rulebook leaves the permission to the GM and does not specify a numeric
 * per-round quota. A default of one is configurable as a campaign rule; zero
 * means unlimited, while each individual attack message can still only be
 * parried once.
 */
export function getTearsParryLimit() {
  const configured = Number(game.settings.get(SYSTEM_ID, "parriesPerRound") ?? 1);
  return Number.isFinite(configured) && configured >= 0 ? Math.floor(configured) : 1;
}

export function getTearsParryStatus(actor, combat = game.combat) {
  const limit = getTearsParryLimit();
  if (!actor || !combat) return { used: 0, limit, remaining: limit, allowed: true, round: null };
  const round = Number(combat.round) || 0;
  const record = actor.getFlag(SYSTEM_ID, "parryTracker") ?? {};
  const matches = record.combatId === combat.id && Number(record.round) === round;
  const used = matches ? Math.max(0, Number(record.used) || 0) : 0;
  return {
    used,
    limit,
    remaining: limit === 0 ? Infinity : Math.max(0, limit - used),
    allowed: limit === 0 || used < limit,
    round
  };
}

/** Reserve one parry before rolling so repeated clicks cannot spend it twice. */
export async function registerTearsParryAttempt(actor, combat = game.combat) {
  if (!actor || !combat) return { allowed: true, used: 0, limit: getTearsParryLimit(), round: null };
  const round = Number(combat.round) || 0;
  const key = `${actor.uuid}:${combat.id}:${round}`;
  if (activeReservations.has(key)) {
    const status = getTearsParryStatus(actor, combat);
    return { ...status, allowed: false, reason: "pending" };
  }
  activeReservations.add(key);
  try {
    const status = getTearsParryStatus(actor, combat);
    if (!status.allowed) return { ...status, reason: "limit" };
    const used = status.used + 1;
    await actor.setFlag(SYSTEM_ID, "parryTracker", { combatId: combat.id, round, used });
    ui.combat?.render?.();
    return { ...status, used, remaining: status.limit === 0 ? Infinity : Math.max(0, status.limit - used), allowed: true };
  } finally {
    activeReservations.delete(key);
  }
}

export function formatTearsParryStatus(actor, combat = game.combat) {
  const status = getTearsParryStatus(actor, combat);
  if (!combat) return `${actor?.name ?? "Charakter"}: außerhalb eines Kampfes`;
  return status.limit === 0
    ? `${actor.name} ${status.used}/∞`
    : `${actor.name} ${status.used}/${status.limit}`;
}

/** The target owns the grapple. Its id also distinguishes consecutive grips by the same token. */
export const grip = actor => actor?.getFlag?.("tears","grappledBy") ?? null;
export const gripId = actor => actor?.getFlag?.("tears","gripId") ?? null;
export function isCurrentGrip(victim, source, id) {
  return Boolean(source && grip(victim) === source && gripId(victim) === (id ?? null));
}
export function findVictim(npc) {
  if (!npc?.uuid) return null;
  const actors = [...(globalThis.canvas?.tokens?.placeables ?? []).map(t => t.actor),
    ...(game.combat?.combatants ?? []).map(c => c.actor), ...(game.actors?.contents ?? [])];
  return actors.find(a => a?.type === "character" && grip(a) === npc.uuid);
}
export function hasBayonet(actor, weapon) {
  const prior = actor.getFlag("tears","gripBayonets");
  return !!weapon?.system?.equipped && !!weapon.system.bayonetMounted &&
    (!grip(actor) || !Array.isArray(prior) || prior.includes(weapon.id));
}
export async function engage(actor, npc) {
  if (grip(actor) || findVictim(npc)) return false;
  await actor.update({
    "flags.tears.grappledBy": npc.uuid, "flags.tears.gripId": foundry.utils.randomID(),
    "flags.tears.gripBayonets": actor.items.filter(i=>i.type==="weapon" && hasBayonet(actor,i)).map(i=>i.id)
  });
  return true;
}
export async function release(actor, source, id) {
  if (!isCurrentGrip(actor,source,id)) return false;
  await actor.update({"flags.tears.-=grappledBy":null,"flags.tears.-=gripId":null,"flags.tears.-=gripBayonets":null});
  return true;
}
export const roundKey = (combat=game.combat) => combat?.round > 0 ? combat.id+":"+combat.round : null;
const reserving = new Set();
export async function reserveAttack(npc) {
  const key = roundKey();
  if (!key) return true;
  if (reserving.has(npc.uuid) || npc.getFlag("tears","lastTrauerndenAttack")===key) {
    ui.notifications.warn(npc.name+" hat in dieser Kampfrunde bereits angegriffen.");
    return false;
  }
  reserving.add(npc.uuid);
  try { await npc.setFlag("tears","lastTrauerndenAttack",key); return true; }
  finally { reserving.delete(npc.uuid); }
}
export const armorSlot = item => ({
  gloves:"hands", boots:"feet", armguards:"arms", hipguards:"hips", legguards:"legs",
  helmet:"head", vest:"torso", clothing:"torso", cloak:"torso"
})[String(item.system.armorType).toLowerCase()] ?? item.system.armorLocation;
export function armorAt(actor, zone) {
  const slots = {"Hände":["hands"],"Arme":["arms"],"Torso":["torso"],"Hüfte abwärts":["hips","legs","feet"],"Kopf":["head"]}[zone] ?? [];
  const pieces = actor.items.filter(i=>i.type==="armor" && i.system.equipped && slots.includes(armorSlot(i)) && i.system.armor>0);
  // One bite hits a single spot. Show overlapping candidates and let the GM adjust.
  return {value: Math.max(0,...pieces.map(i=>Number(i.system.armor))), pieces};
}
export function nextInitiative(combat, counter) {
  const entries = Array.from(combat?.combatants ?? []).filter(c=>!c.defeated && Number(c.initiative)>0);
  const next = Math.min(...entries.map(c => (Math.floor(counter/c.initiative)+1)*c.initiative));
  return { next, due: entries.filter(c=>next%c.initiative===0)
    .sort((a,b)=>(b.actor?.system.attributes.kk??0)-(a.actor?.system.attributes.kk??0)) };
}

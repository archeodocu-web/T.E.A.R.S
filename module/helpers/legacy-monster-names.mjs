/** Correct the former T.E.A.R.S. monster name without replacing custom text. */
const legacyWord = /\bSlowfer\b/gi;
const legacyName = /^Slowfer(?=$|\s|\()/i;

export function legacyMonsterNameChanges(actor) {
  if (actor?.type !== "npc") return {};
  const name = String(actor.name ?? "");
  const archetype = String(actor.system?.npc?.archetype ?? "");
  const gallery = actor.getFlag?.("tears", "galleryCategory");
  const recognized = legacyName.test(name) || /^Schlurfer(?=$|\s|\()/i.test(name)
    || /^(Slowfer|Schlurfer)$/i.test(archetype) || gallery === "slowfer" || gallery === "schlurfer";
  if (!recognized) return {};
  const changes = {};
  if (legacyName.test(name)) changes.name = name.replace(/^Slowfer/i, "Schlurfer");
  if (/^Slowfer$/i.test(archetype)) changes["system.npc.archetype"] = "Schlurfer";
  for (const [path, value] of [
    ["system.details.appearance", actor.system?.details?.appearance],
    ["system.details.background", actor.system?.details?.background],
    ["system.npc.specialName", actor.system?.npc?.specialName],
    ["system.npc.specialDescription", actor.system?.npc?.specialDescription],
    ["system.npc.notes", actor.system?.npc?.notes]
  ]) {
    if (typeof value === "string" && /\bSlowfer\b/i.test(value)) {
      changes[path] = value.replace(legacyWord, "Schlurfer");
    }
  }
  if (gallery === "slowfer") changes["flags.tears.galleryCategory"] = "schlurfer";
  return changes;
}

/** Update only matching NPCs and their matching token labels. Run as GM. */
export async function migrateLegacyMonsterNames() {
  if (!game.user?.isGM) return;
  if (game.users?.activeGM && game.users.activeGM.id !== game.user.id) return;
  for (const actor of game.actors?.contents ?? []) {
    const changes = legacyMonsterNameChanges(actor);
    if (Object.keys(changes).length) await actor.update(changes);
  }
  for (const scene of game.scenes?.contents ?? []) {
    for (const token of scene.tokens?.contents ?? []) {
      const actor = token.actor;
      if (actor?.type !== "npc") continue;
      const changes = legacyMonsterNameChanges(actor);
      // Unlinked tokens have their own actor data.
      if (!token.actorLink && Object.keys(changes).length) await actor.update(changes);
      if (Object.keys(changes).length && /^Slowfer(?=$|\s|\()/i.test(token.name ?? "")) {
        await token.update({name: token.name.replace(/^Slowfer/i, "Schlurfer")});
      } else if (actor?.type === "npc" && /^Slowfer(?=$|\s|\()/i.test(token.name ?? "") &&
        (actor.name?.startsWith("Schlurfer") || actor.system?.npc?.archetype === "Schlurfer")) {
        await token.update({name: token.name.replace(/^Slowfer/i, "Schlurfer")});
      }
    }
  }
}

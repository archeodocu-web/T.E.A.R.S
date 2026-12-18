import { grip, isCurrentGrip, hasBayonet, release } from "./encounter.mjs";
import { SYSTEM_ID } from "./config.mjs";
import { applyTearsChatMode } from "./chat-message-visibility.mjs";
import { resolveTrauerndenParryFromChat, skipTrauerndenParryFromChat, attemptGrappleEscape, helpAllyEscape, performTrauerndenBite, performBayonetGrappleEscape } from "../apps/rules-automation.mjs";
import { getTearsParryStatus, registerTearsParryAttempt } from "./parry-tracker.mjs";

let activeDamageMenu = null;
const activeParryMessages = new Set();
const messageListenerControllers = new WeakMap();
const applyingMagicEffectMessages = new Set();

/**
 * Read message flags using the system's manifest id. The legacy key is read
 * without Document#getFlag so an unregistered scope cannot throw in Foundry.
 */
function getSystemMessageFlags(message) {
  const flags = message?.flags ?? message?._source?.flags ?? {};
  return flags[SYSTEM_ID] ?? flags.howtobeahero ?? {};
}

/** Return the final damage amount stored on a weapon/damage ChatMessage. */
function getDamageAmount(message) {
  if (!message) return null;

  const flags = getSystemMessageFlags(message);
  const damageFlag = flags.damage;
  const flaggedAmount = Number(damageFlag?.amount);
  if (damageFlag?.amount !== undefined && Number.isFinite(flaggedAmount) && flaggedAmount >= 0) {
    return flaggedAmount;
  }

  const rollFlag = flags.roll;
  if (rollFlag?.type === "damage") {
    const total = Number(message.rolls?.[0]?.total);
    if (Number.isFinite(total) && total >= 0) return total;
  }

  // Compatibility with older weapon cards that printed the amount but did
  // not store structured damage flags.
  const content = typeof message.content === "string" ? message.content : "";
  if (/class=["'][^"']*\bhtbah-weapon-roll\b[^"']*["']/i.test(content)) {
    const match = content.match(/<h2\b[^>]*>\s*([0-9]+(?:[.,][0-9]+)?)\s+Damage\b/i);
    if (match) {
      const amount = Number(match[1].replace(",", "."));
      if (Number.isFinite(amount) && amount >= 0) return amount;
    }
  }

  return null;
}

function getStoredTargetActorUuids(message) {
  const flags = getSystemMessageFlags(message);
  const uuids = flags.damage?.targetActorUuids ?? flags.roll?.data?.targetActorUuids;
  return Array.isArray(uuids)
    ? [...new Set(uuids.filter(uuid => typeof uuid === "string" && uuid.length > 0))]
    : [];
}

async function getTargetActors(message) {
  const storedUuids = getStoredTargetActorUuids(message);
  if (storedUuids.length) {
    const documents = await Promise.all(storedUuids.map(async uuid => {
      try {
        return await fromUuid(uuid);
      } catch (error) {
        console.warn(`HowToBeAHero | Could not resolve saved damage target ${uuid}`, error);
        return null;
      }
    }));
    return [...new Map(documents.filter(document => document?.documentName === "Actor")
      .map(actor => [actor.uuid, actor])).values()];
  }

  // Legacy messages without a stored target use the currently T-targeted tokens.
  const actors = Array.from(game.user?.targets ?? [])
    .map(token => token?.actor)
    .filter(Boolean);
  return [...new Map(actors.map(actor => [actor.uuid, actor])).values()];
}

async function applyDamageFromMessage(message) {
  const damage = getDamageAmount(message);
  if (damage === null) {
    ui.notifications.warn(game.i18n.localize("HTBAH.ApplyDamageInvalidMessage"));
    return;
  }

  const targets = await getTargetActors(message);
  if (targets.length === 0) {
    ui.notifications.warn(game.i18n.localize("HTBAH.ApplyDamageNoTarget"));
    return;
  }
  if (targets.length > 1) {
    ui.notifications.warn(game.i18n.localize("HTBAH.ApplyDamageOneTarget"));
    return;
  }

  const actor = targets[0];
  if (!game.user.isGM && !actor.isOwner) {
    ui.notifications.warn(game.i18n.localize("HTBAH.ApplyDamageNoPermission"));
    return;
  }

  const currentHP = Number(actor.system?.attributes?.health?.value);
  if (!Number.isFinite(currentHP)) {
    ui.notifications.error(game.i18n.localize("HTBAH.ApplyDamageNoHealth"));
    return;
  }

  // _prepareArmorClass() totals equipped armor pieces into armorData.total.
  // The system attribute is also read for NPCs/manual armor values.
  const calculatedArmor = Number(actor.armorData?.total);
  const storedArmor = Number(actor.system?.attributes?.armor?.value);
  const armor = Math.max(
    0,
    Number.isFinite(calculatedArmor) ? calculatedArmor : 0,
    Number.isFinite(storedArmor) ? storedArmor : 0
  );

  const rawDamage = Math.max(0, Math.round(damage));
  const appliedDamage = Math.max(0, rawDamage - armor);
  const newHP = Math.max(0, currentHP - appliedDamage);
  const escapedActorName = Handlebars.escapeExpression(actor.name);
  const escapedSource = Handlebars.escapeExpression(message.flavor || game.i18n.localize("HTBAH.Damage"));

  const confirmed = await foundry.applications.api.DialogV2.confirm({
    window: { title: game.i18n.localize("HTBAH.ApplyDamageTitle") },
    content: `
      <p><strong>${escapedActorName}</strong></p>
      <p>${game.i18n.localize("HTBAH.ApplyDamageIncoming")}: <strong>${rawDamage}</strong></p>
      <p>${game.i18n.localize("HTBAH.ApplyDamageArmor")}: <strong>${armor}</strong></p>
      <hr>
      <p>${game.i18n.localize("HTBAH.ApplyDamageFinal")}: <strong>${appliedDamage}</strong></p>
      <p>${game.i18n.localize("HTBAH.ApplyDamageHealth")}: ${currentHP} → <strong>${newHP}</strong></p>
      <small>${escapedSource}</small>
    `,
    yes: { label: game.i18n.localize("HTBAH.ApplyDamageConfirm") },
    no: { label: game.i18n.localize("HTBAH.Cancel") },
    rejectClose: false
  });

  if (confirmed !== true) return;

  await actor.update({ "system.attributes.health.value": newHP });
  ui.notifications.info(game.i18n.format("HTBAH.ApplyDamageSuccess", {
    actor: actor.name,
    damage: appliedDamage,
    hp: newHP
  }));
}

function getMagicUseData(message) {
  const data = getSystemMessageFlags(message).magicUse;
  return data && typeof data === "object" ? data : null;
}

async function resolveMagicActor(magicUse) {
  if (!magicUse?.sourceActorUuid) return null;
  try {
    const actor = await fromUuid(magicUse.sourceActorUuid);
    return actor?.documentName === "Actor" ? actor : null;
  } catch (error) {
    console.warn("HowToBeAHero | Could not resolve magic caster actor.", error);
    return null;
  }
}

async function resolveMagicTargets(magicUse) {
  // New magic-use messages always store the target snapshot taken when the
  // ability was used. An explicitly empty array means that no target was
  // selected at cast time; do not silently apply the effect to a later target.
  if (Array.isArray(magicUse?.targetActorUuids)) {
    if (magicUse.targetActorUuids.length === 0) return [];
    const resolved = await Promise.all(magicUse.targetActorUuids.map(async uuid => {
      try { return await fromUuid(uuid); }
      catch (error) { console.warn(`HowToBeAHero | Could not resolve magic target ${uuid}`, error); return null; }
    }));
    return [...new Map(resolved.filter(actor => actor?.documentName === "Actor").map(actor => [actor.uuid, actor])).values()];
  }

  // Compatibility fallback only for legacy chat messages which predate target snapshots.
  const current = Array.from(game.user?.targets ?? []).map(token => token?.actor).filter(Boolean);
  return [...new Map(current.map(actor => [actor.uuid, actor])).values()];
}

async function applyManaFromMessage(message) {
  const magicUse = getMagicUseData(message);
  if (!magicUse) return;
  if (magicUse.manaSpent) {
    ui.notifications.warn(game.i18n.localize("HTBAH.Magic.ManaAlreadySpent"));
    return;
  }
  const caster = await resolveMagicActor(magicUse);
  if (!caster) {
    ui.notifications.warn(game.i18n.localize("HTBAH.Magic.CasterNotFound"));
    return;
  }
  if (!game.user.isGM && !caster.isOwner) {
    ui.notifications.warn(game.i18n.localize("HTBAH.ApplyDamageNoPermission"));
    return;
  }
  if (message.isOwner === false && !game.user.isGM) {
    ui.notifications.warn(game.i18n.localize("HTBAH.Magic.MessagePermissionDenied"));
    return;
  }
  const cost = Math.max(0, Math.floor(Number(magicUse.manaCost) || 0));
  const currentMana = Number(caster.system?.attributes?.mana?.value);
  if (!Number.isFinite(currentMana)) {
    ui.notifications.error(game.i18n.localize("HTBAH.Magic.ManaPoolMissing"));
    return;
  }
  if (currentMana < cost) {
    ui.notifications.warn(game.i18n.format("HTBAH.Magic.NotEnoughMana", { required: cost, current: currentMana }));
    return;
  }
  if (cost === 0) {
    ui.notifications.info(game.i18n.localize("HTBAH.Magic.NoManaCost"));
    return;
  }
  const remaining = currentMana - cost;
  const confirmed = await foundry.applications.api.DialogV2.confirm({
    window: { title: game.i18n.localize("HTBAH.Magic.ApplyManaTitle") },
    content: `<p><strong>${Handlebars.escapeExpression(caster.name)}</strong></p><p>${game.i18n.localize("HTBAH.Magic.ManaCostShort")}: <strong>${cost}</strong></p><p>${currentMana} → <strong>${remaining}</strong></p>`,
    yes: { label: game.i18n.localize("HTBAH.Magic.DeductMana") },
    no: { label: game.i18n.localize("HTBAH.Cancel") },
    rejectClose: false
  });
  if (confirmed !== true) return;

  // Mark the message first to prevent two rapid clicks from spending twice.
  await message.setFlag(SYSTEM_ID, "magicUse.manaSpent", true);
  try {
    await caster.update({ "system.attributes.mana.value": remaining });
    ui.notifications.info(game.i18n.format("HTBAH.Magic.ManaSpent", { actor: caster.name, cost, remaining }));
  } catch (error) {
    await message.setFlag(SYSTEM_ID, "magicUse.manaSpent", false).catch(() => {});
    throw error;
  }
}

async function applyMagicEffectFromMessage(message) {
  const magicUse = getMagicUseData(message);
  const effect = magicUse?.effect;
  if (!effect || effect.type === "none" || Number(effect.value) <= 0) return;
  const messageKey = message.uuid || message.id;
  if (magicUse.effectApplied || applyingMagicEffectMessages.has(messageKey)) {
    ui.notifications.warn(game.i18n.localize("HTBAH.Magic.EffectAlreadyApplied"));
    return;
  }
  const targets = await resolveMagicTargets(magicUse);
  if (!targets.length) {
    ui.notifications.warn(game.i18n.localize("HTBAH.Magic.NoTarget"));
    return;
  }
  if (targets.length !== 1) {
    ui.notifications.warn(game.i18n.localize("HTBAH.ApplyDamageOneTarget"));
    return;
  }
  const target = targets[0];
  if (!game.user.isGM && !target.isOwner) {
    ui.notifications.warn(game.i18n.localize("HTBAH.ApplyDamageNoPermission"));
    return;
  }

  const effectValue = Math.max(0, Math.floor(Number(effect.value) || 0));
  const durationRounds = Math.max(0, Math.floor(Number(effect.durationRounds) || 0));
  const combat = game.combat;
  const combatStarted = Boolean(combat && ("started" in combat ? combat.started : Number(combat.round) > 0));
  if (durationRounds > 0 && !combatStarted) {
    ui.notifications.warn(game.i18n.localize("HTBAH.Magic.DurationRequiresCombat"));
    return;
  }

  const isV14 = Number.parseInt(String(game.version || "13"), 10) >= 14;
  const effectName = magicUse.itemName || game.i18n.localize("HTBAH.Magic.ProtectiveEffect");
  const effectIcon = magicUse.icon || "icons/svg/shield.svg";
  const effectData = {
    name: effectName,
    label: effectName,
    img: effectIcon,
    icon: effectIcon,
    origin: magicUse.sourceItemUuid || message.uuid,
    disabled: false,
    transfer: false,
    showIcon: CONST.ACTIVE_EFFECT_SHOW_ICON?.ALWAYS ?? 2,
    flags: {
      [SYSTEM_ID]: {
        magicEffect: {
          type: "armor",
          value: effectValue,
          sourceActorUuid: magicUse.sourceActorUuid || null,
          sourceItemUuid: magicUse.sourceItemUuid || null
        }
      }
    }
  };
  if (isV14) {
    effectData.type = CONFIG.ActiveEffect?.defaultType || "base";
    effectData.system = { changes: [] };
    if (durationRounds > 0) {
      effectData.start = foundry.documents.ActiveEffect.getEffectStart(combat);
      effectData.duration = { value: durationRounds, units: "rounds", expiry: "roundStart" };
    }
  } else {
    effectData.changes = [];
    if (durationRounds > 0) {
      effectData.duration = { rounds: durationRounds, startRound: combat.round, startTurn: combat.turn ?? 0 };
    }
  }

  const confirmed = await foundry.applications.api.DialogV2.confirm({
    window: { title: game.i18n.localize("HTBAH.Magic.ApplyEffectTitle") },
    content: `<p><strong>${Handlebars.escapeExpression(target.name)}</strong></p><p>${game.i18n.localize("HTBAH.Magic.ArmorBonus")}: <strong>+${effectValue}</strong></p><p>${durationRounds > 0 ? game.i18n.format("HTBAH.Magic.DurationRoundsValue", { rounds: durationRounds }) : game.i18n.localize("HTBAH.Magic.DurationPermanent")}</p>`,
    yes: { label: game.i18n.localize("HTBAH.Magic.ApplyEffect") },
    no: { label: game.i18n.localize("HTBAH.Cancel") },
    rejectClose: false
  });
  if (confirmed !== true) return;

  applyingMagicEffectMessages.add(messageKey);
  try {
    // Mark first so repeated clicks cannot create duplicate protection effects.
    await message.setFlag(SYSTEM_ID, "magicUse.effectApplied", true);
    await target.createEmbeddedDocuments("ActiveEffect", [effectData]);
    target.prepareData?.();
    if (target.sheet?.rendered) target.sheet.render(false);
    ui.notifications.info(game.i18n.format("HTBAH.Magic.EffectApplied", { actor: target.name, bonus: effectValue }));
  } catch (error) {
    await message.setFlag(SYSTEM_ID, "magicUse.effectApplied", false).catch(() => {});
    throw error;
  } finally {
    applyingMagicEffectMessages.delete(messageKey);
  }
}

function closeDamageActionMenu() {
  if (!activeDamageMenu) return;
  const { element, onPointerDown, onKeyDown, onWindowBlur } = activeDamageMenu;
  document.removeEventListener("pointerdown", onPointerDown, true);
  document.removeEventListener("keydown", onKeyDown, true);
  window.removeEventListener("blur", onWindowBlur);
  element.remove();
  activeDamageMenu = null;
}

function getCombatAction(message) {
  const data = getSystemMessageFlags(message).combatAction;
  return data && typeof data === "object" ? data : null;
}

async function postCombatContextResult(actor, title, content, rolls=[]) {
  return ChatMessage.create(applyTearsChatMode({
    speaker: ChatMessage.getSpeaker({ actor }), flavor: title,
    content: `<section class="tears-roll-card">${content}</section>`, rolls
  }));
}

async function requestDefense(message,defender,allowParry) {
  if (!defender?.isOwner) return ui.notifications.warn("Nur das Ziel darf über die Abwehr entscheiden.");
  return ChatMessage.create(applyTearsChatMode({
    speaker:ChatMessage.getSpeaker({actor:defender}),flavor:"Abwehrentscheidung",
    content:Handlebars.escapeExpression(defender.name)+(allowParry?" möchte parieren.":" verzichtet auf die Parade.")+" Spielleitung, bitte per Rechtsklick bestätigen.",
    flags:{tears:{combatAction:{kind:"defenseRequest",original:message.id,allowParry}}}
  }));
}
async function skipRegularParry(message) {
  const meta=getCombatAction(message);
  if (!meta || meta.parryResolved || meta.parryPending || meta.damageRolled) return;
  if (!game.user.isGM) return requestDefense(message,await fromUuid(meta.targetActorUuid),false);
  await message.update({"flags.tears.combatAction.parryResolved":true,"flags.tears.combatAction.parried":false});
  return rollAttackDamageFromMessage(message);
}

async function resolveChatParry(message, selectedWeaponId = null) {
  const meta = getCombatAction(message);
  if (!meta || meta.parryResolved || meta.parryPending) return;
  if (meta.kind === "trauerndenFirstAttack") return resolveTrauerndenParryFromChat(message, true);
  const defender = await fromUuid(meta.targetActorUuid);
  const attacker = await fromUuid(meta.sourceActorUuid);
  if (!defender || !attacker) { ui.notifications.warn("Angreifer oder Verteidiger konnte nicht gefunden werden."); return; }
  if (!game.user.isGM && !defender.isOwner) { ui.notifications.warn("Nur die Spielleitung oder der betroffene Spieler kann diese Parade ausführen."); return; }
  if (!game.user.isGM && !message.isAuthor) {
    return requestDefense(message,defender,true);
  }
  const penalties = defender._getTearsCheckPenalty?.() ?? { total: 0, confusionExtra: 0, panic: false };
  if (penalties.panic) { ui.notifications.warn("Bei Panik kann keine Parade ausgeführt werden."); return; }
  const equipped = defender.items?.filter(item => item.type === "weapon" && item.system?.equipped) ?? [];
  if (!selectedWeaponId && equipped.length > 1) {
    const options = `<option value="none">Ohne Waffenbonus</option>${equipped.map(item => `<option value="${item.id}">${Handlebars.escapeExpression(item.name)} · PA ${Number(item.system?.parryValue) || 0}</option>`).join("")}`;
    new Dialog({ title: "Parade-Waffe auswählen", content: `<form><label>Welche ausgerüstete Waffe wird für die Parade verwendet?</label><select name="weapon">${options}</select></form>`, buttons: {
      roll: { label: "Parade würfeln", callback: html => { const form = html[0]?.querySelector("form") ?? html.querySelector?.("form"); return resolveChatParry(message, form?.elements.weapon.value || "none"); } },
      cancel: { label: "Abbrechen" }
    } }, { width: 420 }).render(true);
    return;
  }
  const selectedWeapon = selectedWeaponId && selectedWeaponId !== "none" ? equipped.find(item => item.id === selectedWeaponId) : equipped.length === 1 ? equipped[0] : null;
  const bestParry = Number(selectedWeapon?.system?.parryValue) || 0;
  const basePA = defender.type === "npc"
    ? Number(defender.system?.attributes?.combat?.parry) || 0
    : Number(defender.combatData?.pa) || 0;
  const pa = Math.max(0, basePA + bestParry + (Number(defender.system?.attributes?.combat?.parryModifier) || 0) - (penalties.total || 0) - (penalties.confusionExtra || 0));
  const messageKey = message.uuid || message.id;
  if (activeParryMessages.has(messageKey)) return;
  activeParryMessages.add(messageKey);
  await message.setFlag(SYSTEM_ID, "combatAction.parryPending", true);
  try {
    const reservation = await registerTearsParryAttempt(defender);
    if (!reservation.allowed) {
      await message.setFlag(SYSTEM_ID, "combatAction.parryPending", false);
      await message.setFlag(SYSTEM_ID, "combatAction.parryResolved", true);
      await message.setFlag(SYSTEM_ID, "combatAction.parried", false);
      const limitText = reservation.limit === 0 ? "unbegrenzt" : `${reservation.used}/${reservation.limit}`;
      ui.notifications.warn(`${defender.name} hat sein Parade-Kontingent (${limitText}) ausgeschöpft. Der Angriff ist nicht pariert; der Schadenswurf ist jetzt freigegeben.`);
      await postCombatContextResult(defender, "Parade-Kontingent ausgeschöpft", `${Handlebars.escapeExpression(defender.name)} kann in dieser Runde nicht mehr parieren. Der Angriff bleibt unabwehrt; im Kontextmenü kann jetzt der Schaden gewürfelt werden.`);
      ui.combat?.render?.();
      return;
    }
    const roll = await (new Roll("1d20")).evaluate();
    const result = Number(roll.total);
    const success = result === 1 || (result !== 20 && result <= pa);
    await message.setFlag(SYSTEM_ID, "combatAction.parryResolved", true);
    await message.setFlag(SYSTEM_ID, "combatAction.parried", success);
    await message.setFlag(SYSTEM_ID, "combatAction.parryRoll", result);
    await postCombatContextResult(defender, "Parade", `W20 ${result} gegen PA ${pa} (Basis ${basePA} + Waffen-Paradebonus ${bestParry} − Mali ${penalties.total || 0}). <strong>${success ? "Parade gelungen – Angriff abgewehrt." : "Parade misslungen – der Treffer kann Schaden verursachen."}</strong><p>Paraden in dieser Kampfrunde: ${reservation.limit === 0 ? `${reservation.used} (unbegrenzt)` : `${reservation.used}/${reservation.limit}`}</p>`, [roll]);

    // Rulebook p.40: a successful parry with a pointed melee weapon or blade
    // against an unarmed attacker causes half the parrying weapon's damage.
    const attackerHasWeapon = meta.kind === "weaponAttack" ? Boolean(meta.weaponUuid) : attacker.items?.some(item => item.type === "weapon" && item.system?.equipped);
    if (success && !attackerHasWeapon) {
      const eligible = selectedWeapon && (/nahkampfwaffen\s*spitz|klingenwaffen/i.test(String(selectedWeapon.system?.weaponType || ""))
        || ["melee-pointed", "melee-edged"].includes(String(selectedWeapon.system?.weaponCategory || ""))) ? [selectedWeapon] : [];
      if (eligible.length) {
        const options = eligible.map(item => `<option value="${item.id}">${Handlebars.escapeExpression(item.name)} · ${Handlebars.escapeExpression(String(item.system?.formula || "1d6"))}</option>`).join("");
        new Dialog({
          title: "Parade gegen waffenlosen Angreifer",
          content: `<form><p>Das Regelwerk sieht bei einer erfolgreichen Parade mit einer spitzen Nahkampfwaffe oder Klingenwaffe gegen einen unbewaffneten Angreifer halben Waffenschaden vor.</p><label>Verwendete Parade-Waffe</label><select name="weapon">${options}</select></form>`,
          buttons: { roll: { label: "Halben Schaden würfeln", callback: async html => {
            const form = html[0]?.querySelector("form") ?? html.querySelector?.("form");
            const weapon = eligible.find(item => item.id === form?.elements.weapon.value);
            if (!weapon) return;
            const formula = String(weapon.system?.formula || "1d6").replace(/(\d+)\s*[wW]\s*(\d+)/g, "$1d$2");
            if (!/^[0-9dD+\-*/().\s]+$/.test(formula)) { ui.notifications.warn("Ungültige Schadensformel der Parade-Waffe."); return; }
            const retaliation = await (new Roll(`(${formula})/2`)).evaluate();
            await ChatMessage.create(applyTearsChatMode({
              speaker: ChatMessage.getSpeaker({ actor: defender }), flavor: "Halber Waffenschaden durch Parade",
              content: `<section class="tears-roll-card"><strong>${Handlebars.escapeExpression(attacker.name)}</strong> erleidet halben Schaden durch ${Handlebars.escapeExpression(weapon.name)}: <strong>${retaliation.total}</strong>.</section>`,
              rolls: [retaliation], flags: { tears: { damage: { amount: Math.max(0, Number(retaliation.total) || 0), targetActorUuids: [attacker.uuid] } } }
            }));
          } }, cancel: { label: "Abbrechen" } }
        }, { width: 460 }).render(true);
      }
    }
  } finally {
    await message.setFlag(SYSTEM_ID, "combatAction.parryPending", false).catch(() => {});
    activeParryMessages.delete(messageKey);
    ui.combat?.render?.();
  }
}

async function rollAttackDamageFromMessage(message) {
  const meta = getCombatAction(message);
  if (!meta || meta.damageRolled || !meta.success && meta.kind === "legacy") return;
  if (meta.parryResolved && meta.parried) { ui.notifications.info("Der Angriff wurde erfolgreich pariert; es entsteht kein Schaden."); return; }
  if (!meta.parryResolved && meta.targetActorUuid) {
    ui.notifications.warn("Entscheide zuerst: Parade ausführen oder auf eine Parade verzichten.");
    return;
  }
  const source = await fromUuid(meta.sourceActorUuid);
  if (!source) { ui.notifications.warn("Der Angreifer konnte nicht gefunden werden."); return; }
  await message.setFlag(SYSTEM_ID, "combatAction.damageRolled", true);
  const critical = Boolean(meta.criticalSuccess);
  if (meta.weaponUuid) {
    const weapon = await fromUuid(meta.weaponUuid);
    if (!weapon || weapon.type !== "weapon") { await message.setFlag(SYSTEM_ID, "combatAction.damageRolled", false); ui.notifications.warn("Die verwendete Waffe wurde nicht gefunden."); return; }
    const damageResult = await source.rollWeaponDamage(weapon, { critical, formulaOverride: meta.damageFormula || null, targetActorUuid: meta.targetActorUuid || null });
    if (!damageResult) await message.setFlag(SYSTEM_ID, "combatAction.damageRolled", false);
    return damageResult;
  }
  const formula = String(meta.damageFormula || "1d6").replace(/(\d+)\s*[wW]\s*(\d+)/g, "$1d$2");
  if (!/^[0-9dD+\-*/().\s]+$/.test(formula)) { await message.setFlag(SYSTEM_ID, "combatAction.damageRolled", false); ui.notifications.warn("Ungültige Schadensformel."); return; }
  try {
    const roll = await (new Roll(critical ? `(${formula})*2` : formula)).evaluate();
    await ChatMessage.create(applyTearsChatMode({ speaker: ChatMessage.getSpeaker({ actor: source }), flavor: "Automatischer Angriffsschaden", content: `<section class="tears-roll-card">Schaden: <strong>${roll.total}</strong>${critical ? " · Kritischer Treffer, Schaden verdoppelt" : ""}</section>`, rolls: [roll], flags: { tears: { damage: { amount: Number(roll.total) || 0, targetActorUuids: meta.targetActorUuid ? [meta.targetActorUuid] : [] } } } }));
  } catch (error) {
    await message.setFlag(SYSTEM_ID, "combatAction.damageRolled", false);
    console.error("T.E.A.R.S. | Damage roll from chat action failed", error);
    ui.notifications.error("Schadenswurf konnte nicht ausgeführt werden.");
  }
}

async function chooseOwnedCharacterForRescue(zombie, victim) {
  const owned = game.actors.filter(actor => actor.type === "character" && !grip(actor) && actor.uuid !== victim.uuid && (game.user.isGM || actor.isOwner));
  const helper = game.user.character && owned.some(actor => actor.id === game.user.character.id) ? game.user.character : owned.length === 1 ? owned[0] : null;
  if (helper) return helpAllyEscape(helper, zombie,null,null,{victim});
  if (!owned.length) { ui.notifications.warn("Du hast keinen eigenen Spielercharakter für den Befreiungsangriff."); return; }
  const options = owned.map(actor => `<option value="${actor.id}">${Handlebars.escapeExpression(actor.name)}</option>`).join("");
  new Dialog({ title: "Mitspieler befreien", content: `<form><label>Helfender Charakter</label><select name="helper">${options}</select></form>`, buttons: {
    roll: { label: "Befreiungsangriff", callback: html => { const form = html[0]?.querySelector("form") ?? html.querySelector?.("form"); const actor = owned.find(entry => entry.id === form?.elements.helper.value); if (actor) helpAllyEscape(actor, zombie,null,null,{victim}); } },
    cancel: { label: "Abbrechen" }
  } }, { width: 380 }).render(true);
}

/**
 * Show a small native HTML menu at the mouse position. This deliberately does
 * not instantiate Foundry's ContextMenu class: the right-click handler belongs
 * to the ChatMessage HTMLElement supplied by renderChatMessageHTML.
 */
async function openDamageActionMenu(event, message) {
  closeDamageActionMenu();

  const menu = document.createElement("div");
  menu.className = "htbah-damage-context-menu";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", game.i18n.localize("HTBAH.ChatActions"));

  const actions = [];
  if (getDamageAmount(message) !== null) {
    actions.push({ icon: "fa-solid fa-shield-heart", label: game.i18n.localize("HTBAH.ApplyDamage"), run: () => applyDamageFromMessage(message) });
  }
  const magicUse = getMagicUseData(message);
  if (magicUse) {
    if (Number(magicUse.manaCost) > 0 && !magicUse.manaSpent) {
      actions.push({ icon: "fa-solid fa-droplet", label: game.i18n.localize("HTBAH.Magic.DeductMana"), run: () => applyManaFromMessage(message) });
    }
    if (magicUse.effect?.type === "armor" && Number(magicUse.effect.value) > 0 && !magicUse.effectApplied) {
      actions.push({ icon: "fa-solid fa-shield", label: game.i18n.localize("HTBAH.Magic.ApplyEffect"), run: () => applyMagicEffectFromMessage(message) });
    }
  }

  const combatAction = getCombatAction(message);
  if (combatAction) {
    if (combatAction.kind === "calmRequest") {
      const target=await fromUuid(combatAction.targetActorUuid);
      const today=()=>new Date().toLocaleDateString("en-CA");
      const amount=combatAction.amount;
      if (target && (game.user.isGM || target.isOwner) && Number.isInteger(amount) && amount>=6 && amount<=11) {
        actions.push({icon:"fas fa-heart",label:target.name+" · "+amount+" GG bestätigen",run:async()=>{
          if(target.getFlag("tears","calmedDay")===today() || combatAction.day!==today()) return ui.notifications.warn("Bereits beruhigt oder veraltete Probe.");
          const gg=target.system.attributes.mentalHealth;
          await target.update({"system.attributes.mentalHealth.value":Math.min(gg.max,gg.value+amount),"flags.tears.calmedDay":today()});
        }});
      }
    } else if (combatAction.kind === "defenseRequest" && game.user.isGM) {
      const original=game.messages.get(combatAction.original);
      const data=original && getCombatAction(original);
      if (["weaponAttack","npcAttack","trauerndenFirstAttack"].includes(data?.kind) && !data.parryResolved) {
        const target=await fromUuid(data.targetActorUuid);
        if (target) actions.push({icon:"fas fa-shield",label:target.name+(combatAction.allowParry?" · Parade würfeln":" · Verzicht bestätigen"),
          run:()=>data.kind==="trauerndenFirstAttack" ? resolveTrauerndenParryFromChat(original,combatAction.allowParry) : combatAction.allowParry ? resolveChatParry(original) : skipRegularParry(original)});
      }
    } else if (combatAction.kind === "releaseRequest") {
      const victim=await fromUuid(combatAction.targetActorUuid);
      if (victim && (game.user.isGM || victim.isOwner) && isCurrentGrip(victim,combatAction.sourceActorUuid,combatAction.gripId)) {
        actions.push({icon:"fas fa-hand",label:victim.name+" · Befreiung bestätigen",
          run:()=>release(victim,combatAction.sourceActorUuid,combatAction.gripId)});
      }
    } else if (combatAction.kind === "trauerndenFirstAttack" && !combatAction.parryResolved) {
      if (combatAction.parryPending) {
        actions.push({ icon: "fa-solid fa-hourglass-half", label: "Parade wird bereits ausgewürfelt", run: () => ui.notifications.info("Die Parade für diesen Angriff läuft bereits.") });
      } else {
        const defender = await fromUuid(combatAction.targetActorUuid);
        const status = defender ? getTearsParryStatus(defender) : null;
        if (status && !status.allowed) {
          actions.push({
            icon: "fa-solid fa-shield-halved",
            label: `PA verbraucht (${status.used}/${status.limit || "∞"}) – Folgeangriff ausführen`,
            run: () => skipTrauerndenParryFromChat(message)
          });
        } else {
          actions.push({ icon: "fa-solid fa-shield", label: "Parade ausführen", run: () => resolveChatParry(message) });
          actions.push({ icon: "fa-solid fa-skull", label: "Keine Parade – Folgeangriff", run: () => skipTrauerndenParryFromChat(message) });
        }
      }
    } else if (["weaponAttack", "npcAttack"].includes(combatAction.kind) && !combatAction.damageRolled) {
      if (!combatAction.parryResolved && combatAction.targetActorUuid) {
        if (combatAction.parryPending) {
          actions.push({ icon: "fa-solid fa-hourglass-half", label: "Parade wird bereits ausgewürfelt", run: () => ui.notifications.info("Die Parade für diesen Angriff läuft bereits.") });
        } else {
          const defender = await fromUuid(combatAction.targetActorUuid);
          const status = defender ? getTearsParryStatus(defender) : null;
          if (status && !status.allowed) actions.push({ icon: "fa-solid fa-shield-halved", label: `Parade bereits verbraucht (${status.used}/${status.limit || "∞"})`, run: () => ui.notifications.warn("Das Parade-Kontingent für diese Kampfrunde ist bereits ausgeschöpft.") });
          else actions.push({ icon: "fa-solid fa-shield", label: "Parade ausführen", run: () => resolveChatParry(message) });
          actions.push({ icon: "fa-solid fa-forward", label: combatAction.criticalSuccess ? "Keine Parade – kritischen Schaden (×2)" : "Keine Parade – Schaden würfeln", run: () => skipRegularParry(message) });
        }
      } else if (!combatAction.parried) {
        actions.push({ icon: combatAction.criticalSuccess ? "fa-solid fa-burst" : "fa-solid fa-dice", label: combatAction.criticalSuccess ? "Kritischen Schaden würfeln (×2)" : "Schaden würfeln", run: () => rollAttackDamageFromMessage(message) });
      }
    } else if (combatAction.kind === "grapple") {
      const victim = await fromUuid(combatAction.targetActorUuid);
      const zombie = await fromUuid(combatAction.sourceActorUuid);
      if (!zombie || !isCurrentGrip(victim,combatAction.sourceActorUuid,combatAction.gripId)) {
        ui.notifications.info("Dieses Handgemenge ist vorbei."); return;
      }
      if (victim && (game.user.isGM || victim.isOwner)) actions.push({ icon: "fa-solid fa-hand-fist", label: "Freikämpfen", run: () => attemptGrappleEscape(victim) });
      const victimBayonet = victim?.items?.find(item => item.type === "weapon" && hasBayonet(victim,item));
      if (victim && victimBayonet && (game.user.isGM || victim.isOwner)) actions.push({ icon: "fa-solid fa-khanda", label: `Mit Bajonett befreien (${victimBayonet.name})`, run: () => performBayonetGrappleEscape(victim, zombie) });
      if (zombie && victim) actions.push({ icon: "fa-solid fa-people-arrows-left-right", label: "Mitspieler retten (+5 Angriff / +4 Schaden)", run: () => chooseOwnedCharacterForRescue(zombie, victim) });
      if (zombie && victim && (game.user.isGM || zombie.isOwner)) actions.push({ icon: "fa-solid fa-teeth", label: "Bissangriff ausführen", run: () => performTrauerndenBite(zombie, victim) });
    }
  }

  if (!actions.length) return ui.notifications.info("Keine weitere Aktion für diese Nachricht verfügbar.");
  for (const entry of actions) {
    const action = document.createElement("button");
    action.type = "button";
    action.className = "htbah-damage-context-menu__item";
    action.setAttribute("role", "menuitem");
    const icon = document.createElement("i");
    icon.className = entry.icon;
    icon.setAttribute("aria-hidden", "true");
    action.append(icon, document.createTextNode(entry.label));
    action.addEventListener("click", async clickEvent => {
      clickEvent.preventDefault();
      clickEvent.stopPropagation();
      closeDamageActionMenu();
      try {
        await entry.run();
      } catch (error) {
        console.error("HowToBeAHero | Could not execute ChatMessage action.", error);
        ui.notifications.error(game.i18n.localize("HTBAH.ApplyDamageFailed"));
      }
    });
    menu.append(action);
  }

  if (!actions.length) return;
  document.body.append(menu);

  const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
  const viewportHeight = document.documentElement.clientHeight || window.innerHeight;
  const bounds = menu.getBoundingClientRect();
  const left = Math.max(6, Math.min(event.clientX, viewportWidth - bounds.width - 6));
  const top = Math.max(6, Math.min(event.clientY, viewportHeight - bounds.height - 6));
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;

  const onPointerDown = pointerEvent => {
    if (!menu.contains(pointerEvent.target)) closeDamageActionMenu();
  };
  const onKeyDown = keyEvent => {
    if (keyEvent.key === "Escape") closeDamageActionMenu();
  };
  const onWindowBlur = () => closeDamageActionMenu();

  activeDamageMenu = { element: menu, onPointerDown, onKeyDown, onWindowBlur };
  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("blur", onWindowBlur);

  menu.querySelector("button")?.focus({ preventScroll: true });
}

/**
 * Modern Foundry hook. Attach the right-click listener directly to each
 * rendered damage, magic-use, or T.E.A.R.S. combat-action ChatMessage HTMLElement;
 * no deprecated ChatMessage render hook or ChatLog context-option hook is used.
 */
function onRenderChatMessageHTML(message, html) {
  if (!(html instanceof HTMLElement)) return;

  const messageElement = html.matches?.(".chat-message")
    ? html
    : html.querySelector?.(".chat-message") ?? html;

  const previousController = messageListenerControllers.get(messageElement);
  previousController?.abort();
  messageElement.classList.remove("htbah-damage-context-target");

  if (getDamageAmount(message) === null && !getMagicUseData(message) && !getCombatAction(message)) return;

  messageElement.classList.add("htbah-damage-context-target");
  if (message.id) messageElement.dataset.messageId = message.id;

  const controller = new AbortController();
  messageListenerControllers.set(messageElement, controller);
  messageElement.addEventListener("contextmenu", event => {
    event.preventDefault();
    event.stopPropagation();
    openDamageActionMenu(event, message).catch(error => {
      console.error("T.E.A.R.S. | Chat-Kontextmenü konnte nicht geöffnet werden.", error);
      ui.notifications.error("Chat-Aktionsmenü konnte nicht geöffnet werden.");
    });
  }, { capture: true, signal: controller.signal });
}

/** Register only the modern HTML rendering hook for damage ChatMessages. */
export function registerDamageApplicationContextMenu() {
  if (!globalThis.Hooks?.on) {
    console.error("HowToBeAHero | Hooks API is unavailable; damage action could not be registered.");
    return;
  }

  Hooks.on("renderChatMessageHTML", onRenderChatMessageHTML);
  console.info("HowToBeAHero | Damage right-click action bound via renderChatMessageHTML.");
}

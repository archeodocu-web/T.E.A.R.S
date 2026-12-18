import { grip, gripId, isCurrentGrip, engage, release, findVictim, reserveAttack, roundKey, hasBayonet, armorAt, armorSlot, nextInitiative } from "../helpers/encounter.mjs";
/** T.E.A.R.S. rulebook automation: recovery, second attempts, grapples, bites and unarmed combat. */
import { applyTearsChatMode } from "../helpers/chat-message-visibility.mjs";
import { registerTearsParryAttempt, formatTearsParryStatus } from "../helpers/parry-tracker.mjs";
function Dialog(...args) { const Type=globalThis.foundry?.appv1?.api?.Dialog ?? globalThis.Dialog; return new Type(...args); }
const esc = value => Handlebars.escapeExpression(String(value ?? ""));
const rollD = async formula => { const roll = new Roll(String(formula).replace(/[wW]/g, "d")); await roll.evaluate(); return roll; };
const currentDay = () => new Date().toLocaleDateString("en-CA");
const effectiveTalentValue = talent => {
  const assigned = Number(talent?.system?.value) || 0;
  const profession = Number(talent?.system?.professionBonus) || 0;
  const base = profession > 0 ? Math.max(assigned, profession) : assigned;
  return base + (Number(talent?.system?.professionVariableBonus) || 0) + (Number(talent?.system?.hobbyBonus) || 0);
};
const targetActor = () => Array.from(game.user.targets ?? []).map(token => token.actor).find(Boolean) ?? null;
const post = (actor, title, content, rolls=[], combatAction=null, extraFlags={}) => ChatMessage.create(applyTearsChatMode({ speaker: ChatMessage.getSpeaker({actor}), flavor: title, content: `<section class="tears-roll-card">${content}</section>`, rolls, flags: { tears: { ...(combatAction ? { combatAction } : {}), ...extraFlags } } }));

export async function openTearsRestDialog(actor) {
  if (!actor || actor.type !== "character") return;
  const content = `<form class="tears-rest-form">
    <h3>Schlaf / Regeneration nach T.E.A.R.S. S. 14–15</h3>
    <p>Aktiviere die Bedingungen, die für diese Nacht gelten. Die Erholung wird nach der passenden Tabellenzeile berechnet.</p>
    <fieldset><legend>Lebensenergie</legend>
      <label><input type="checkbox" name="leWounds"> Unversorgte Wunden</label>
      <label><input type="checkbox" name="leHunger"> Hunger</label>
      <label><input type="checkbox" name="lePoorSleep"> Schlechte Schlafbedingungen</label>
      <label><input type="checkbox" name="leFear" ${Number(actor.system.attributes.mentalHealth.value) < (Number(actor.system.attributes.mentalHealth.max)||0)/2 ? "checked" : ""}> Angst</label>
    </fieldset>
    <fieldset><legend>Geistige Gesundheit</legend>
      <label><input type="checkbox" name="ggWounds"> Unversorgte Wunden</label>
      <label><input type="checkbox" name="ggHunger"> Hunger</label>
      <label><input type="checkbox" name="ggPoorSleep"> Schlechte Schlafbedingungen</label>
      <label><input type="checkbox" name="ggExhaustion" ${Number(actor.system.attributes.health.value) < (Number(actor.system.attributes.health.max)||0)/2 ? "checked" : ""}> Erschöpfung</label>
    </fieldset>
  </form>`;
  new Dialog({title:`Schlafregeneration · ${actor.name}`, content, buttons:{
    apply:{label:"Regeneration anwenden", callback:async html=>{
      const form=html[0]?.querySelector("form") ?? html.querySelector?.("form"); if(!form) return;
      const checked=name=>Boolean(form.elements[name]?.checked);
      const le={w:checked("leWounds"),h:checked("leHunger"),p:checked("lePoorSleep"),f:checked("leFear")};
      const gg={w:checked("ggWounds"),h:checked("ggHunger"),p:checked("ggPoorSleep"),e:checked("ggExhaustion")};
      const leGain=(le.w&&le.h&&le.p&&le.f)?5:(le.h&&le.p&&le.f)?7:(le.p&&le.f)?10:le.f?15:(!le.w&&!le.h&&!le.p&&!le.f)?20:null;
      const ggGain=(gg.w&&gg.h&&gg.p&&gg.e)?5:(gg.h&&gg.p&&gg.e)?7:(gg.p&&gg.e)?10:gg.e?15:(!gg.w&&!gg.h&&!gg.p&&!gg.e)?20:null;
      if(leGain===null||ggGain===null){ui.notifications.warn("Diese Bedingungskombination ist in der Tabelle nicht ausdrücklich aufgeführt. Bitte durch die Spielleitung festlegen.");return;}
      const leBefore=Number(actor.system.attributes.health.value)||0, ggBefore=Number(actor.system.attributes.mentalHealth.value)||0;
      const leAfter=Math.min(Number(actor.system.attributes.health.max)||leBefore,leBefore+leGain);
      const ggAfter=Math.min(Number(actor.system.attributes.mentalHealth.max)||ggBefore,ggBefore+ggGain);
      await actor.update({"system.attributes.health.value":leAfter,"system.attributes.mentalHealth.value":ggAfter});
      await post(actor,"Schlafregeneration",`<strong>${esc(actor.name)}</strong><p>LE: +${leAfter-leBefore} (${leBefore} → ${leAfter})</p><p>GG: +${ggAfter-ggBefore} (${ggBefore} → ${ggAfter})</p>`);
    }}, cancel:{label:"Abbrechen"}
  }},{width:660,resizable:true}).render(true);
}

export async function openTearsGMCheckDialog(actor) {
  if(!actor || !game.user.isGM) return;
  const talents=actor.items.filter(i=>i.type==="ability"&&!i.system?.isWeaponTalent);
  const weapons=actor.items.filter(i=>i.type==="weapon");
  const talentOptions=talents.map(i=>`<option value="${esc(i.id)}">${esc(i.name)}</option>`).join("");
  const weaponOptions=weapons.map(i=>`<option value="${esc(i.id)}">${esc(i.name)}</option>`).join("");
  const attributes=Object.entries(CONFIG.TEARS.attributes).map(([key,data])=>`<option value="${esc(key)}">${esc(game.i18n.localize(data.label))}</option>`).join("");
  const content=`<form><div class="form-group"><label>Probentyp</label><select name="kind"><option value="talent">Talentprobe</option><option value="attribute">Attributsprobe</option><option value="weaponAttack">Waffenangriff</option><option value="weaponParry">Waffenparade</option></select></div><div class="form-group"><label>Talent</label><select name="talent">${talentOptions}</select></div><div class="form-group"><label>Attribut</label><select name="attribute">${attributes}</select></div><div class="form-group"><label>Waffe</label><select name="weapon">${weaponOptions}</select></div><div class="form-group"><label>Einmaliger Modifikator (Talentpunkte / Zielwert)</label><input name="modifier" type="number" value="0"></div><p class="hint">Die Sichtbarkeit verwendet die aktuelle Würfel-/Chat-Einstellung von Foundry.</p></form>`;
  new Dialog({title:`Spielleiter-Probe · ${actor.name}`,content,buttons:{roll:{label:"Probe würfeln",callback:html=>{
    const f=html[0]?.querySelector("form")??html.querySelector?.("form");if(!f)return;const modifier=Number(f.elements.modifier.value)||0;const kind=f.elements.kind.value;
    if(kind==="talent"){const talent=actor.items.get(f.elements.talent.value);if(talent)actor.rollTalent(talent,{modifier});}
    else if(kind==="attribute")actor.rollAttribute(f.elements.attribute.value,{modifier});
    else {const weapon=actor.items.get(f.elements.weapon.value);if(weapon)actor.rollWeaponCheck(weapon,kind==="weaponParry"?"parry":"attack",{modifier});}
  }},cancel:{label:"Abbrechen"}}},{width:500}).render(true);
}

export async function openTearsCalmDialog(actor) {
  if(!actor || actor.type!=="character") return;
  const targets=game.actors.filter(a=>a.type==="character"&&a.id!==actor.id);
  if(!targets.length){ui.notifications.warn("Keine anderen Charaktere vorhanden.");return;}
  const content=`<form class="tears-calm-form"><label>Zu beruhigender Charakter</label><select name="target">${targets.map(a=>`<option value="${esc(a.id)}">${esc(a.name)} (GG ${a.system.attributes.mentalHealth.value}/${a.system.attributes.mentalHealth.max})</option>`).join("")}</select></form>`;
  new Dialog({title:`Beruhigen / Angst lindern · ${actor.name}`,content,buttons:{roll:{label:"Talentprobe ablegen",callback:async html=>{
    const f=html[0]?.querySelector("form")??html.querySelector?.("form");const target=game.actors.get(f?.elements.target.value);if(!target)return;
    const last=target.getFlag("tears","calmedDay");if(last===currentDay()){ui.notifications.warn(`${target.name} wurde heute bereits beruhigt.`);return;}
    const talent=actor.items.find(i=>i.type==="ability"&&i.name.toLocaleLowerCase("de")==="beruhigen/angst lindern");
    if(!talent){ui.notifications.warn("Dieses Talent ist auf dem Charakter nicht vorhanden.");return;}
    const result=await actor.rollTalent(talent);if(!result?.success)return;
    const healing=await rollD("1d6+5");const before=Number(target.system.attributes.mentalHealth.value)||0;const after=Math.min(Number(target.system.attributes.mentalHealth.max)||before,before+Number(healing.total));
    if(!game.user.isGM && !target.isOwner) {
      return post(actor,"Beruhigen gelungen",esc(target.name)+" kann "+healing.total+" GG zurückerhalten. Spielleitung oder Ziel bitte per Rechtsklick bestätigen.",[healing],{kind:"calmRequest",day:currentDay(),targetActorUuid:target.uuid,amount:Number(healing.total)});
    }
    await target.update({"system.attributes.mentalHealth.value":after,"flags.tears.calmedDay":currentDay()});
    await post(actor,"Beruhigen / Angst lindern",`<strong>${esc(target.name)}</strong> erhält ${healing.total} GG zurück (${before} → ${after}). Die tägliche Anwendung für diesen Charakter ist verbraucht.`,[healing]);
  }},cancel:{label:"Abbrechen"}}},{width:540,resizable:true}).render(true);
}

function getGrappledBy(actor){return actor.getFlag("tears","grappledBy")??null;}
export async function attemptGrappleEscape(actor){
  const grappledBy=getGrappledBy(actor);
  if(!grappledBy){ui.notifications.info("Dieser Charakter befindet sich nicht im Handgemenge.");return;}
  if(!actor?.isOwner&&!game.user.isGM)return;
  const weapons=actor.items.filter(item=>item.type==="weapon"&&item.system?.equipped&&(
    item.system?.attackMode==="melee" || (isFirearmWeapon(item)&&hasBayonet(actor,item))
  ));
  const options=[...weapons.map(item=>({value:item.uuid,label:`${item.name}${isFirearmWeapon(item)?" (Bajonett)":""}`})),{value:"unarmed",label:"Waffenloser Angriff"}];
  const zombie=await fromUuid(grappledBy);
  const id=gripId(actor);
  const content=`<form><p>${esc(actor.name)} wird${zombie?` von ${esc(zombie.name)}`:""} im Handgemenge gehalten. Alle Proben sind um 5 erschwert.</p><label>Angriffsart zum Freikämpfen</label><select name="escapeAttack">${options.map(option=>`<option value="${esc(option.value)}">${esc(option.label)}</option>`).join("")}</select><p>Ein erfolgreicher Nahkampfangriff beendet das Handgemenge. Schusswaffen sind nur mit einem vorab aufgesetzten Bajonett verwendbar.</p></form>`;
  new Dialog({title:`Freikämpfen · ${actor.name}`,content,buttons:{roll:{label:"Angriff würfeln",callback:async html=>{
    const form=html[0]?.querySelector("form")??html.querySelector?.("form");const choice=form?.elements.escapeAttack?.value||"unarmed";
    if(!isCurrentGrip(actor,grappledBy,id)) return ui.notifications.warn("Dieses Handgemenge ist vorbei.");
    if(choice==="unarmed") return openUnarmedAttack(actor);
    const weapon=await fromUuid(choice);
    if(!weapon||weapon.type!=="weapon"||!weapon.system?.equipped){ui.notifications.warn("Die gewählte Waffe ist nicht mehr ausgerüstet.");return;}
    return actor.rollWeaponCheck(weapon,"attack");
  }},cancel:{label:"Abbrechen"}}},{width:460}).render(true);
}

export async function startTrauerndenAttack(npc){
  if(!npc||npc.type!=="npc")return;
  const target=targetActor();
  if(game.user.targets.size!==1 || !target||target.type!=="character"){
    ui.notifications.warn("Bitte zuerst den betroffenen Spielercharakter als Ziel auswählen.");
    return;
  }
  if (grip(target) || findVictim(npc)) return ui.notifications.warn("Das Handgemenge läuft bereits. Nutze bei der nächsten Attacke den Biss.");
  if (!await reserveAttack(npc)) return;
  const at=Math.max(0,Number(npc.system.attributes.combat.attackMelee)||0);
  const first=await rollD("1d20");
  const firstResult=Number(first.total);
  const firstHit=firstResult===1||(firstResult!==20&&firstResult<=at);
  if(!firstHit){
    await post(npc,"Trauernden-Angriff",`Erster Angriff: W20 ${firstResult} gegen AT ${at}. <strong>Fehlschlag – kein Folgeangriff.</strong>`,[first]);
    return;
  }
  const meta={kind:"trauerndenFirstAttack",round:roundKey(),sourceActorUuid:npc.uuid,targetActorUuid:target.uuid,attackValue:at,firstRoll:firstResult,parryResolved:false,followupResolved:false};
  await post(npc,"Trauernden-Angriff",`<strong>${esc(target.name)}</strong> wird von ${esc(npc.name)} angegriffen. Erster Angriff: W20 ${firstResult} gegen AT ${at} – <strong>Treffer.</strong><p>Die Spielleitung kann jetzt per Rechtsklick auf diese Nachricht eine Parade zulassen oder direkt den nicht parierbaren Folgeangriff ausführen.</p>`,[first],meta);
}

/** Resolve the first attack of a Trauernder from its chat card context menu. */
const pendingDefenses = new Set();
export async function resolveTrauerndenParryFromChat(message, allowParry=true, selectedWeaponId=null){
  if (!message || pendingDefenses.has(message.id)) return;
  pendingDefenses.add(message.id);
  try {return await resolveDefense(message,allowParry,selectedWeaponId);}
  finally {pendingDefenses.delete(message.id);}
}
async function resolveDefense(message, allowParry, selectedWeaponId){
  const meta=message?.flags?.tears?.combatAction;
  if(meta?.kind!=="trauerndenFirstAttack"||meta.followupResolved||meta.parryResolved||meta.parryPending)return;
  const npc=await fromUuid(meta.sourceActorUuid);
  const target=await fromUuid(meta.targetActorUuid);
  if(!npc||!target)return;
  if(!game.user.isGM&&!target.isOwner){ui.notifications.warn("Nur die Spielleitung oder der betroffene Spieler kann diese Parade ausführen.");return;}
  if (meta.round && meta.round !== roundKey()) return ui.notifications.warn("Dieser Angriff gehört zu einer früheren Runde.");
  if (grip(target) || findVictim(npc)) return ui.notifications.warn("Ein Handgemenge läuft bereits.");
  if (!game.user.isGM && (!target.isOwner || !message.isAuthor)) {
    if (!target.isOwner) return;
    const request = {kind:"defenseRequest", original:message.id, allowParry};
    return post(target,"Abwehrentscheidung",esc(target.name)+(allowParry?" möchte parieren.":" verzichtet auf die Parade.")+" Spielleitung, bitte per Rechtsklick bestätigen.",[],request);
  }
  let parried=false;
  if(allowParry){
    const penalties=target._getTearsCheckPenalty?.()||{total:0,confusionExtra:0,panic:false};
    if(penalties.panic){ui.notifications.warn("Bei Panik kann keine Parade ausgeführt werden.");return;}
    const paBase=target.type==="npc"?Number(target.system?.attributes?.combat?.parry)||0:Number(target.combatData?.pa)||0;
    const equipped=target.items?.filter(item=>item.type==="weapon"&&item.system?.equipped)??[];
    if(!selectedWeaponId&&equipped.length>1){
      const options=`<option value="none">Ohne Waffenbonus</option>${equipped.map(item=>`<option value="${esc(item.id)}">${esc(item.name)} · PA ${Number(item.system?.parryValue)||0}</option>`).join("")}`;
      new Dialog({title:"Parade-Waffe auswählen",content:`<form><label>Welche ausgerüstete Waffe wird für die Parade verwendet?</label><select name="weapon">${options}</select></form>`,buttons:{roll:{label:"Parade würfeln",callback:html=>{const form=html[0]?.querySelector("form")??html.querySelector?.("form");return resolveTrauerndenParryFromChat(message,true,form?.elements.weapon.value||"none");}},cancel:{label:"Abbrechen"}}},{width:420}).render(true);
      return;
    }
    const selectedWeapon=selectedWeaponId==="none" ? null : selectedWeaponId ? equipped.find(item=>item.id===selectedWeaponId) : equipped.length===1?equipped[0]:null;
    const parryBonus=Number(selectedWeapon?.system?.parryValue)||0;
    const pa=Math.max(0,paBase+parryBonus+(Number(target.system?.attributes?.combat?.parryModifier)||0)-penalties.total-(penalties.confusionExtra||0));
    await message.setFlag("tears","combatAction.parryPending",true);
    const reservation=await registerTearsParryAttempt(target);
    if(!reservation.allowed){
      await message.setFlag("tears","combatAction.parryPending",false);
      await message.setFlag("tears","combatAction.parryResolved",true);
      await message.setFlag("tears","combatAction.parried",false);
      ui.notifications.warn(`${target.name} hat in dieser Kampfrunde keine Parade mehr frei. Der nicht parierbare Folgeangriff des Trauernden wird jetzt ausgeführt.`);
      await post(npc,"Parade aufgebraucht",`${esc(target.name)} kann in dieser Runde nicht mehr parieren. Deshalb folgt jetzt automatisch der nicht parierbare zweite Angriff. Trifft er, erscheint anschließend die Aktion „Mitspieler retten“ (+5 Angriff, +4 Schaden).`);
      await resolveTrauerndenFollowup(message,npc,target,meta);
      ui.combat?.render?.();
      return;
    }
    try{
      const die=await rollD("1d20");
      parried=Number(die.total)===1||(Number(die.total)!==20&&Number(die.total)<=pa);
      await message.setFlag("tears","combatAction.parryResolved",true);
      await message.setFlag("tears","combatAction.parried",parried);
      await post(target,"Parade gegen Trauernden",`W20 ${die.total} gegen PA ${pa}. <strong>${parried?"Parade gelungen – der Folgeangriff entfällt.":"Parade misslungen – der nicht parierbare Folgeangriff folgt."}</strong><p>Paraden in dieser Kampfrunde: ${reservation.limit===0?`${reservation.used} (unbegrenzt)`:`${reservation.used}/${reservation.limit}`}</p>`,[die]);
      if(parried){
        const eligible=selectedWeapon&&(/nahkampfwaffen\s*spitz|klingenwaffen/i.test(String(selectedWeapon.system?.weaponType||""))||["melee-pointed","melee-edged"].includes(String(selectedWeapon.system?.weaponCategory||"")))?[selectedWeapon]:[];
        if(eligible.length){
          const options=eligible.map(item=>`<option value="${esc(item.id)}">${esc(item.name)} · ${esc(item.system?.formula||"1d6")}</option>`).join("");
          new Dialog({title:"Parade gegen unbewaffneten Trauernden",content:`<form><p>Erfolgreiche Parade mit spitzer Nahkampfwaffe/Klingenwaffe: halber Waffenschaden gegen den unbewaffneten Angreifer.</p><label>Parade-Waffe</label><select name="weapon">${options}</select></form>`,buttons:{roll:{label:"Halben Schaden würfeln",callback:async html=>{
            const form=html[0]?.querySelector("form")??html.querySelector?.("form");const weapon=eligible.find(item=>item.id===form?.elements.weapon.value);if(!weapon)return;
            const formula=String(weapon.system?.formula||"1d6").replace(/(\d+)\s*[wW]\s*(\d+)/g,"$1d$2");
            if(!/^[0-9dD+\-*/().\s]+$/.test(formula)){ui.notifications.warn("Ungültige Schadensformel der Parade-Waffe.");return;}
            const retaliation=await rollD(`(${formula})/2`);
            await post(target,"Halber Waffenschaden durch Parade",`<strong>${esc(npc.name)}</strong> erleidet durch ${esc(weapon.name)} halben Waffenschaden: ${retaliation.total}.`,[retaliation],null,{damage:{amount:Math.max(0,Number(retaliation.total)||0),targetActorUuids:[npc.uuid]}});
          }},cancel:{label:"Abbrechen"}}},{width:440}).render(true);
        }
      }
    } finally {
      await message.setFlag("tears","combatAction.parryPending",false).catch(()=>{});
      ui.combat?.render?.();
    }
  } else {
    await message.setFlag("tears","combatAction.parryResolved",true);
    await post(npc,"Trauernden-Angriff",`${esc(target.name)} verzichtet auf eine Parade. Der nicht parierbare Folgeangriff wird ausgeführt.`);
  }
  if(!parried) await resolveTrauerndenFollowup(message,npc,target,meta);
}

async function resolveTrauerndenFollowup(message,npc,target,meta){
  if(meta.followupResolved || message.flags?.tears?.combatAction?.followupResolved)return;
  await message.setFlag("tears","combatAction.followupResolved",true);
  const at=Math.max(0,Number(npc.system.attributes.combat.attackMelee)||0);
  const second=await rollD("1d20");
  const result=Number(second.total);
  const secondHit=result===1||(result!==20&&result<=at);
  if(secondHit){
    if (!await engage(target,npc)) return;
    const grappleMeta={kind:"grapple",gripId:gripId(target),sourceActorUuid:npc.uuid,targetActorUuid:target.uuid};
    await post(npc,"Trauernden – Handgemenge",`Zweiter, nicht parierbarer Angriff: W20 ${result} gegen AT ${at}. <strong>${esc(target.name)} wird ins Handgemenge gezogen.</strong><p><strong>Rettung durch Mitspieler:</strong> Ein Charakter in der Nähe, der selbst nicht im Handgemenge steckt, kann den Trauernden mit einem gezielten erfolgreichen Angriff wegstoßen: +5 auf den Angriff und +4 Schaden. Rechtsklick auf diese Nachricht → „Mitspieler retten“.</p><p>Der Betroffene kann alternativ „Freikämpfen“ oder mit einem zuvor aufgesetzten Bajonett angreifen.</p>`,[second],grappleMeta);
  }else{
    await post(npc,"Trauernden-Folgeangriff",`Zweiter, nicht parierbarer Angriff: W20 ${result} gegen AT ${at}. <strong>Folgeangriff verfehlt – kein Handgemenge.</strong>`,[second]);
  }
}

/** Context-menu action to deliberately skip the optional first parade. */
export async function skipTrauerndenParryFromChat(message){
  return resolveTrauerndenParryFromChat(message,false);
}

/** A victim may use a pre-mounted bayonet while grappled; ordinary handgemenge penalty −5 applies. */
export async function performBayonetGrappleEscape(actor, zombieOverride=null){
  if(!actor||actor.type!=="character")return;
  const zombie=zombieOverride||targetActor();
  if(!zombie||zombie.type!=="npc"||getGrappledBy(actor)!==zombie.uuid){
    ui.notifications.warn("Der Charakter befindet sich nicht mit diesem Trauernden im Handgemenge.");return;
  }
  const weapon=actor.items?.find(item=>item.type==="weapon"&&item.system?.equipped&&isFirearmWeapon(item)&&hasBayonet(actor,item));
  if(!weapon){ui.notifications.warn("Keine ausgerüstete Schusswaffe mit aufgesetztem Bajonett gefunden.");return;}
  return actor.rollWeaponCheck(weapon,"attack");
}

export async function performTrauerndenBite(npc, targetOverride=null){
  if(!npc||npc.type!=="npc")return;const target=targetOverride || findVictim(npc) || targetActor();if(!target||target.type!=="character"){ui.notifications.warn("Bitte zuerst den gebissenen Charakter als Ziel auswählen.");return;}
  if(getGrappledBy(target)!==npc.uuid){ui.notifications.warn("Der ausgewählte Charakter befindet sich nicht im Handgemenge mit diesem Trauernden.");return;}
  if (!game.user.isGM && !target.isOwner) return ui.notifications.warn("Die Spielleitung muss den Biss ausführen.");
  const id=gripId(target);
  if (!await reserveAttack(npc)) return;
  const at=Math.max(0,Number(npc.system.attributes.combat.attackMelee)||0);const attack=await rollD("1d20");const hit=Number(attack.total)===1||(Number(attack.total)!==20&&Number(attack.total)<=at);
  if(!hit){await post(npc,"Trauernden-Biss",`Bissangriff: W20 ${attack.total} gegen AT ${at}. <strong>Misslungen.</strong>`,[attack]);return;}
  const locationRoll=await rollD("1d6");
  const locations={1:"Hände",2:"Arme",3:"Torso",4:"Hüfte abwärts",5:"Kopf"};
  const resolveBiteLocation=async location=>{
    const baseFormula=String(npc.system.npc?.meleeDamage||"1d6").replace(/[wW]/g,"d");const damage=await rollD(Number(attack.total)===1?`(${baseFormula})*2`:baseFormula);
    const protection=armorAt(target,location);
    const gear=protection.pieces.map(i=>esc(i.name)+" ("+Number(i.system.armor)+")").join(", ");
    const content=`<form class="tears-bite"><p>Biss an: <strong>${location}</strong>. Schaden: <strong>${damage.total}</strong>.</p><p>${gear||"Kein passender Schutz erkannt"}</p><label>Rüstung am Trefferort prüfen</label><input type="number" name="armor" min="0" value="${protection.value}"><small>Vorschlag aus dem stärksten passenden Teil. Bei überlappenden Zonen bitte anpassen.</small>${location==="Hände"?'<label><input type="checkbox" name="amputate"> Sofortige Amputation (Spielleitung bestätigt)</label>':''}<p>Nur wenn der Schaden den Rüstungswert übersteigt, tritt eine Infektion ein.</p></form>`;
    new Dialog({title:`Biss-Schaden · ${target.name}`,content,buttons:{apply:{label:"Schaden / Infektion anwenden",callback:async html=>{
      if (!isCurrentGrip(target,npc.uuid,id)) return ui.notifications.warn("Das Handgemenge ist bereits beendet.");
      const f=html[0]?.querySelector("form")??html.querySelector?.("form");const armor=Math.max(0,Number(f?.elements.armor.value)||0);const penetrates=Number(damage.total)>armor;const amputated=penetrates&&location==="Hände"&&Boolean(f?.elements.amputate?.checked);const actual=Math.max(0,Number(damage.total)-armor);const before=Number(target.system.attributes.health.value)||0;const after=Math.max(0,before-actual);
      await target.update({"system.attributes.health.value":after});
      const prior=target.getFlag("tears","infected");
      if (penetrates && !amputated && (!prior || prior.handCanAmputate)) {
        await target.setFlag("tears","infected",{location,day:currentDay(),handCanAmputate:location==="Hände"});
      }
      if (amputated) {
        await target.setFlag("tears","amputatedHand",true);
        if (prior?.handCanAmputate) await target.unsetFlag("tears","infected");
      }
      const infection=amputated?"Hand amputiert. Medizinische Versorgung ist nötig. Eine Infektion an anderer Stelle bleibt bestehen.":penetrates?(location==="Hände"?"Infizierte Hand. Sofortige Amputation und medizinische Hilfe sind möglich.":"Infektion! Die Spielleitung übernimmt die Verwandlung."):"Kein Durchdringen der Rüstung.";
      await post(npc,"Trauernden-Biss",`<strong>${esc(target.name)}</strong>: ${location}. Schaden ${damage.total} − Rüstung ${armor} = ${actual}. LE ${before} → ${after}.<p>${infection}</p>`,[attack,locationRoll,damage]);
    }},cancel:{label:"Abbrechen"}}},{width:480}).render(true);
  };
  if(locationRoll.total===6){
    new Dialog({title:"Körperstellenwurf: 6",content:"<p>Das Regelwerk nennt bei einer 6 „Verfehlt/Hals“. Bitte als Spielleitung festlegen:</p>",buttons:{miss:{label:"Verfehlt",callback:()=>post(npc,"Trauernden-Biss",`Körperstellenwurf: 6 – Biss verfehlt.`,[attack,locationRoll])},neck:{label:"Hals getroffen",callback:()=>resolveBiteLocation("Hals")}}},{width:380}).render(true);
    return;
  }
  await resolveBiteLocation(locations[locationRoll.total]);
}

function isFirearmWeapon(weapon) {
  const category = String(weapon?.system?.weaponCategory || "");
  const talent = String(weapon?.system?.weaponType || "");
  return category.startsWith("firearm-") || /^Schusswaffen\b/i.test(talent);
}

function getAbilityByName(actor, name) {
  return actor.items?.find(item => item.type === "ability" && item.name.toLocaleLowerCase("de") === String(name).toLocaleLowerCase("de")) ?? null;
}

/** Read protection automatically from equipped armor inventory items. */
function getEquippedArmorCoverage(actor) {
  const covered = new Set();
  for (const item of actor?.items ?? []) {
    if (item.type !== "armor" || !item.system?.equipped || Number(item.system?.armor) <= 0) continue;
    const slot = armorSlot(item);
    if (slot) covered.add(slot);
  }
  return {
    hands: covered.has("hands"),
    arms: covered.has("arms"),
    feet: covered.has("feet"),
    legs: covered.has("legs"),
    head: covered.has("head"),
    torso: covered.has("torso"),
    hips: covered.has("hips")
  };
}

function armorCoverageSummary(coverage) {
  const label = (name, value) => `${name}: ${value ? "vorhanden" : "fehlt"}`;
  return [label("Handschutz", coverage.hands), label("Armschutz", coverage.arms), label("Fußschutz", coverage.feet), label("Beinschutz", coverage.legs)].join(" · ");
}

/**
 * Rescue an ally from a Trauernden. The helper chooses an actually equipped
 * melee weapon, an equipped firearm for a targeted shot, or an unarmed attack.
 * Rulebook p.44: +5 to the rescue attack and +4 damage; untrained firearm
 * users suffer -5. Bow/crossbow items are intentionally not treated as firearms.
 */
export async function helpAllyEscape(actor, zombieOverride=null, selectedMode=null, selectedWeaponUuid=null, protection={}){
  if(!actor||actor.type!=="character")return;
  const zombie=zombieOverride || targetActor();
  if(!zombie||zombie.type!=="npc"){ui.notifications.warn("Bitte den Trauernden als Ziel auswählen.");return;}
  if(actor.getFlag("tears","grappledBy")){ui.notifications.warn("Ein Charakter, der selbst in einem Handgemenge steckt, kann laut Regelwerk keinen Mitspieler befreien.");return;}
  const victim=protection.victim ?? findVictim(zombie);
  if(victim && grip(victim)!==zombie.uuid) return ui.notifications.warn("Das Handgemenge ist vorbei.");
  const id=gripId(victim);
  if (selectedMode && protection.gripId !== undefined && protection.gripId !== id) return ui.notifications.warn("Das Handgemenge hat sich geändert.");
  if(!victim){ui.notifications.warn("Dieser Trauernde hält aktuell keinen Charakter im Handgemenge.");return;}

  const equipped=actor.items.filter(i=>i.type==="weapon"&&i.system?.equipped);
  const melee=equipped.filter(w=>w.system?.attackMode==="melee");
  const firearms=equipped.filter(isFirearmWeapon);
  const bayonets=equipped.filter(w=>isFirearmWeapon(w)&&w.system?.bayonetMounted);
  const options=[
    ...melee.map(w=>({value:`melee:${w.uuid}`,label:`Nahkampfangriff – ${w.name}`})),
    ...firearms.map(w=>({value:`shot:${w.uuid}`,label:`Gezielter Schuss – ${w.name}`})),
    ...bayonets.map(w=>({value:`bayonet:${w.uuid}`,label:`Bajonettstoß – ${w.name}`})),
    {value:"unarmed",label:"Waffenloser Befreiungsangriff"}
  ];
  if(!selectedMode){
    const selectOptions=options.map(o=>`<option value="${esc(o.value)}">${esc(o.label)}</option>`).join("");
    new Dialog({
      title:`Mitspieler befreien – ${actor.name}`,
      content:`<form><p>${esc(victim.name)} wird von ${esc(zombie.name)} im Handgemenge gehalten.</p><label>Angriffsart wählen</label><select name="rescueMode">${selectOptions}</select>${firearms.length?'<label>Entfernung für gezielten Schuss</label><select name="shotRange"><option>5m</option><option>10m</option><option>25m</option><option>50m</option><option>100m</option></select>':""}<fieldset><legend>Waffenloses Talent (nur bei waffenlosem Angriff)</legend><select name="unarmedStyle"><option value="none">Ohne Talent</option>${getAbilityByName(actor,"Ringen/Faustkampf")?'<option value="ringen">Ringen/Faustkampf</option>':""}${getAbilityByName(actor,"Kampfsport")?'<option value="sport">Kampfsport</option>':""}</select><label>Talentpunkte auf Angriff</label><input type="number" name="unarmedAllocation" min="0" value="${effectiveTalentValue(getAbilityByName(actor,"Ringen/Faustkampf")||getAbilityByName(actor,"Kampfsport"))}"><label>Talentpunkte auf Parade (Rest)</label><input type="number" name="unarmedParryAllocation" min="0" value="0"></fieldset><fieldset><legend>Voraussetzung</legend><label><input type="checkbox" name="nearbyConfirmed"> Helfer befindet sich in der Nähe des Handgemenges (durch Spielleitung bestätigt)</label></fieldset><fieldset><legend>Automatisch erkannte, ausgerüstete Rüstung</legend><p>${esc(armorCoverageSummary(getEquippedArmorCoverage(actor)))}</p><small>Handschuhe, Armschutz, Stiefel und Beinschutz werden anhand ihres Körperbereichs im Inventar erkannt.</small></fieldset><p>Regelbonus: +5 auf den Angriff und +4 auf den Schaden.</p></form>`,
      buttons:{go:{label:"Befreiungsangriff ausführen",callback:html=>{
        const form=html[0]?.querySelector("form")??html.querySelector?.("form");
        const [mode,uuid]=String(form?.elements.rescueMode.value||"unarmed").split(":");
        return helpAllyEscape(actor,zombie,mode,uuid||null,{victim,gripId:id,distance:form?.elements.shotRange?.value,nearbyConfirmed:form?.elements.nearbyConfirmed?.checked,unarmedStyle:form?.elements.unarmedStyle?.value,unarmedAllocation:Number(form?.elements.unarmedAllocation?.value)||0,unarmedParryAllocation:Number(form?.elements.unarmedParryAllocation?.value)||0});
      }},cancel:{label:"Abbrechen"}},
      default:"go"
    }).render(true);
    return;
  }
  if(!protection.nearbyConfirmed){ui.notifications.warn("Die Spielleitung muss bestätigen, dass der Helfer sich in der Nähe befindet. Das Regelwerk nennt dafür keine feste Meterzahl.");return;}

  const penalties=actor._getTearsCheckPenalty?.()||{total:0,confusionExtra:0,panic:false};
  if(penalties.panic){ui.notifications.warn("Bei Panik kann keine Befreiungsaktion ausgeführt werden.");return;}
  const armorCoverage=getEquippedArmorCoverage(actor);
  const weapon=selectedWeaponUuid?await fromUuid(selectedWeaponUuid):null;
  if (weapon && !equipped.some(i=>i.uuid===weapon.uuid)) return ui.notifications.warn("Eigene ausgerüstete Waffe wählen.");
  let base=0,allocation=0,target=0,damageFormula="1d6-2",label="Waffenloser Befreiungsangriff",extra="";
  let unarmedStyle="none";

  if(selectedMode==="melee"){
    if(!weapon||weapon.type!=="weapon"||!weapon.system?.equipped||weapon.system?.attackMode!=="melee"){
      ui.notifications.warn("Die ausgewählte Nahkampfwaffe ist nicht mehr ausgerüstet.");return;
    }
    const weaponTalent=getAbilityByName(actor,String(weapon.system?.weaponType||""));
    base=Number(actor.combatData?.atn)||0;
    allocation=Number(weapon.system?.attackValue)||0;
    const meleeBudget=effectiveTalentValue(weaponTalent);
    if(!weaponTalent||allocation+(Number(weapon.system?.parryValue)||0)!==meleeBudget){ui.notifications.warn(`Angriffs- und Paradepunkte müssen den Talentwert vollständig verteilen (${allocation+(Number(weapon.system?.parryValue)||0)} / ${meleeBudget}).`);return;}
    target=Math.max(0,base+allocation+5-(penalties.total||0)-(penalties.confusionExtra||0));
    damageFormula=String(weapon.system?.formula||"1d6-2").replace(/[wW]/g,"d");
    label=`Befreiungsangriff mit ${weapon.name}`;
  } else if(selectedMode==="shot"){
    if(!weapon||weapon.type!=="weapon"||!weapon.system?.equipped||!isFirearmWeapon(weapon)){
      ui.notifications.warn("Ein gezielter Befreiungsschuss ist nur mit einer ausgerüsteten Schusswaffe möglich.");return;
    }
    const talentName=String(weapon.system?.weaponType||"");
    const firearmTalent=getAbilityByName(actor,talentName);
    const firearmBudget=effectiveTalentValue(firearmTalent);
    const trained=firearmBudget>=8;
    base=Number(actor.combatData?.atd)||0;
    const distances=["5m","10m","25m","50m","100m"];
    const ladder=distances.map(key=>Number(weapon.system["distance"+key])||0);
    if(ladder.some((v,i)=>v<0 || (i && v>ladder[i-1]))) return ui.notifications.warn("Bitte die Distanzklassen der Waffe korrigieren.");
    const distance=protection.distance || "5m";
    if(!distances.includes(distance)) return;
    allocation=ladder.some(Boolean)?ladder[distances.indexOf(distance)]:Number(weapon.system.attackValue)||0;
    const rangedAllocated=(ladder.some(Boolean)?ladder.reduce((a,b)=>a+b,0):allocation)+(Number(weapon.system?.parryValue)||0);
    if(!firearmTalent||rangedAllocated!==firearmBudget){ui.notifications.warn(`Distanz- und Paradepunkte müssen den Schusswaffen-Talentwert vollständig verteilen (${rangedAllocated} / ${firearmBudget}).`);return;}
    target=Math.max(0,base+allocation+5-(trained?0:5)-(penalties.total||0)-(penalties.confusionExtra||0));
    damageFormula=String(weapon.system?.formula||"1d6-2").replace(/[wW]/g,"d");
    label=`Gezielter Befreiungsschuss mit ${weapon.name} · ${distance}`;
    extra=trained?"Schusswaffenwert mindestens 8; kein zusätzlicher Malus.":"Schusswaffenwert unter 8; −5 wegen ungeübtem Schuss.";
  } else if(selectedMode==="bayonet"){
    if(!weapon||weapon.type!=="weapon"||!weapon.system?.equipped||!isFirearmWeapon(weapon)||!weapon.system?.bayonetMounted){
      ui.notifications.warn("Für den Bajonettstoß muss eine Schusswaffe mit aufgesetztem Bajonett ausgerüstet sein.");return;
    }
    const talentName=String(weapon.system?.bayonetTalent||"Nahkampfwaffen spitz");
    const talent=getAbilityByName(actor,talentName);
    base=Number(actor.combatData?.atn)||0;
    const talentBudget=effectiveTalentValue(talent);
    allocation=Number(weapon.system?.bayonetAttackValue)||talentBudget;
    if(!talent||!talentBudget||allocation!==talentBudget){ui.notifications.warn(`Das Bajonett-Talent „${talentName}“ fehlt oder die Bajonett-Angriffspunkte verteilen seinen Wert nicht vollständig (${allocation} / ${talentBudget}).`);return;}
    target=Math.max(0,base+allocation+5-(penalties.total||0)-(penalties.confusionExtra||0));
    damageFormula=String(weapon.system?.bayonetFormula||weapon.system?.formula||"1d6-2").replace(/[wW]/g,"d");
    label=`Bajonett-Befreiungsangriff mit ${weapon.name}`;
    extra=`Bajonett-Talent: ${talentName}.`;
  } else if(selectedMode==="unarmed"){
    const ringen=getAbilityByName(actor,"Ringen/Faustkampf");
    const sport=getAbilityByName(actor,"Kampfsport");
    unarmedStyle=protection.unarmedStyle || (ringen?"ringen":sport?"sport":"none");
    const talent=unarmedStyle==="ringen"?ringen:unarmedStyle==="sport"?sport:null;
    const maxAllocation=effectiveTalentValue(talent);
    base=Number(actor.combatData?.atn)||0;
    allocation=talent?(Number(protection.unarmedAllocation)||0):0;
    const unarmedTotal=allocation+(Number(protection.unarmedParryAllocation)||0);
    if(unarmedStyle!=="none" && (maxAllocation<=0 || allocation<0 || Number(protection.unarmedParryAllocation)<0)) return ui.notifications.warn("Für diese Technik benötigst du gültige Talentpunkte.");
    if(talent&&unarmedTotal!==maxAllocation){ui.notifications.warn(`Ringen/Kampfsport-Punkte müssen vollständig auf AT und PA verteilt werden (${unarmedTotal} / ${maxAllocation}).`);return;}
    target=Math.max(0,base+allocation+5-(penalties.total||0)-(penalties.confusionExtra||0));
    const kk=Number(actor.system?.attributes?.kk)||0;
    const ge=Number(actor.system?.attributes?.ge)||0;
    damageFormula=unarmedStyle==="ringen"?`1d6+(${kk}/5)`:unarmedStyle==="sport"?`1d6+(${ge}/3)`:"1d6-2";
    label=`Waffenloser Befreiungsangriff${unarmedStyle==="ringen"?" (Ringen)":unarmedStyle==="sport"?" (Kampfsport)":""}`;
    extra=unarmedStyle==="ringen"?"Ringen/Faustkampf wird verwendet.":unarmedStyle==="sport"?"Kampfsport wird verwendet.":"Ohne Waffentalent: Grundschaden 1W6−2.";
    if(unarmedStyle==="sport" && !(armorCoverage.hands&&armorCoverage.feet&&armorCoverage.arms&&armorCoverage.legs)){
      extra += ` Kampfsport-Polsterung: ${armorCoverageSummary(armorCoverage)}. Fehlender Schutz wird zur Kennzeichnung im Chat ausgegeben.`;
    }
  } else {
    ui.notifications.warn("Unbekannte Befreiungsart.");return;
  }

  target=Math.max(0,target+(Number(actor.system.attributes.combat?.attackModifier)||0));
  const attack=await rollD("1d20");
  const result=Number(attack.total);
  const hit=result===1||(result!==20&&result<=target);
  let damage=null;
  const critical = result === 1;
  if(hit){
    damage=await rollD(critical ? `((${damageFormula})+4)*2` : `(${damageFormula})+4`);
    if (!isCurrentGrip(victim,zombie.uuid,id)) return ui.notifications.warn("Das Handgemenge ist vorbei.");
    if (game.user.isGM || victim.isOwner) await release(victim,zombie.uuid,id);
  }
  let selfDamage=null;
  if(selectedMode==="unarmed"&&unarmedStyle!=="sport"&&!armorCoverage.hands){
    selfDamage=await rollD("1d6");
    const hp=Number(actor.system?.attributes?.health?.value)||0;
    await actor.update({"system.attributes.health.value":Math.max(0,hp-Number(selfDamage.total))});
  }
  const pending=hit && !game.user.isGM && !victim.isOwner;
  const request=pending?{kind:"releaseRequest",targetActorUuid:victim.uuid,sourceActorUuid:zombie.uuid,gripId:id}:null;
  await post(actor,esc(label),
    `Angriff auf ${esc(zombie.name)} zum Befreien von ${esc(victim.name)}. W20 ${result} gegen AT ${target} (Befreiungsbonus +5; Schadenbonus +4). ${extra?`<br>${esc(extra)}`:""}<br><strong>${pending?"Treffer – Spielleitung oder Opfer bitte per Rechtsklick die Befreiung bestätigen.":hit?"Treffer – Handgemenge beendet.":"Fehlschlag – Handgemenge besteht weiter."}</strong>${damage?`<p>Schaden: ${damage.total}${critical?" (kritisch verdoppelt)":""}</p>`:""}${selfDamage?`<p>Eigenschaden durch ungeschützten Faustkampf: ${selfDamage.total}</p>`:""}`,
    [attack,...(damage?[damage]:[]),...(selfDamage?[selfDamage]:[])],request,damage?{damage:{amount:Number(damage.total)||0,targetActorUuids:[zombie.uuid]}}:{});
}

export async function openUnarmedAttack(actor){
  if(!actor||actor.type!=="character")return;
  if(!actor.isOwner&&!game.user.isGM)return;
  const ringen=actor.items.find(i=>i.type==="ability"&&/ringen\/faustkampf/i.test(i.name));
  const sport=actor.items.find(i=>i.type==="ability"&&/kampfsport/i.test(i.name));
  const ringenValue=effectiveTalentValue(ringen), sportValue=effectiveTalentValue(sport);
  const defaultStyle=effectiveTalentValue(ringen)>0?"ringen":effectiveTalentValue(sport)>0?"sport":"none";
  const defaultAllocation=defaultStyle==="ringen"?ringenValue:defaultStyle==="sport"?sportValue:0;
  const originalGrip=grip(actor), id=gripId(actor);
  const content=`<form>
    <label>Angriffsart</label><select name="style"><option value="none" ${defaultStyle==="none"?"selected":""}>Ohne Talent (1W6−2)</option>${ringen?`<option value="ringen" ${defaultStyle==="ringen"?"selected":""}>Ringen (1W6 + KK/5)</option>`:""}${sport?`<option value="sport" ${defaultStyle==="sport"?"selected":""}>Kampfsport (1W6 + GE/3)</option>`:""}</select>
    <label>Talentpunkte auf Angriff</label><input name="allocation" type="number" min="0" value="${defaultAllocation}" />
    <label>Talentpunkte auf Parade (Rest des Talentwerts)</label><input name="parryAllocation" type="number" min="0" value="0" />
    <fieldset><legend>Automatisch erkannte, ausgerüstete Rüstung</legend><p>${esc(armorCoverageSummary(getEquippedArmorCoverage(actor)))}</p><small>Die Zuordnung kommt aus den Körperbereich-Feldern deiner ausgerüsteten Rüstungsteile.</small></fieldset>
    <p>Bei einem Charakter im Handgemenge gilt zusätzlich der Handgemenge-Malus von −5. Ein erfolgreicher Angriff kann ihn daraus befreien.</p>
  </form>`;
  new Dialog({title:`Waffenloser Angriff · ${actor.name}`,content,buttons:{roll:{label:"Angriff würfeln",callback:async html=>{
    const f=html[0]?.querySelector("form")??html.querySelector?.("form");if(!f)return;
    if (grip(actor)!==originalGrip || gripId(actor)!==id) return ui.notifications.warn("Handgemenge hat sich geändert. Bitte erneut würfeln.");
    const style=f.elements.style.value||"none";
    const talent=style==="ringen"?ringen:style==="sport"?sport:null;
    let allocation=Math.max(0,Number(f.elements.allocation.value)||0);
    let parryAllocation=Math.max(0,Number(f.elements.parryAllocation.value)||0);
    const armor=getEquippedArmorCoverage(actor);
    const maxTalent=effectiveTalentValue(talent);
    if(style!=="none" && maxTalent<=0) return ui.notifications.warn("Für diese Technik benötigst du Talentpunkte.");
    if(talent&&allocation+parryAllocation!==maxTalent){ui.notifications.warn(`Angriffs- und Paradepunkte müssen den Talentwert vollständig verteilen (${allocation+parryAllocation} / ${maxTalent}).`);return;}
    if(!talent){allocation=0;parryAllocation=0;}
    const penalties=actor._getTearsCheckPenalty?.()||{total:0,confusionExtra:0,panic:false};
    if(penalties.panic){ui.notifications.warn("Bei Panik sind keine Proben möglich.");return;}
    const base=Number(actor.combatData?.atn)||0;
    const stance=Number(actor.system?.attributes?.combat?.attackModifier)||0;
    const target=Math.max(0,base+allocation+stance-(penalties.total||0)-(penalties.confusionExtra||0));
    const attack=await rollD("1d20");
    const result=Number(attack.total);
    const critical=result===1;
    const success=critical||(result!==20&&result<=target);
    let damage=null,selfDamage=null;
    const wasGrappled=Boolean(actor.getFlag("tears","grappledBy"));
    let selectedTarget=targetActor();
    if(wasGrappled){try{selectedTarget=await fromUuid(actor.getFlag("tears","grappledBy"));}catch{}}
    const kk=Number(actor.system?.attributes?.kk)||0,ge=Number(actor.system?.attributes?.ge)||0;
    // Keep the exact fractional divisor from the rulebook; do not round KK/5 or GE/3.
    const formula=style==="ringen"?`1d6+(${kk}/5)`:style==="sport"?`1d6+(${ge}/3)`:"1d6-2";
    if(success){
      if(!selectedTarget) damage=await rollD(critical?`(${formula})*2`:formula);
      if(wasGrappled) await release(actor,originalGrip,id);
    }
    if(style!=="sport"&&!armor.hands){selfDamage=await rollD("1d6");const hp=Number(actor.system.attributes.health.value)||0;await actor.update({"system.attributes.health.value":Math.max(0,hp-Number(selfDamage.total))});}
    const sportMissing=style==="sport"&&!(armor.hands&&armor.feet&&armor.arms&&armor.legs);
    const sportWarning=sportMissing?`Kampfsport ohne vollständige Polsterung: ${armorCoverageSummary(armor)}. Die regelkonforme Schadlosigkeit ist nicht gegeben; die weitere Folge legt die Spielleitung fest.`:"";
    const meta=success&&selectedTarget?{kind:"weaponAttack",sourceActorUuid:actor.uuid,targetActorUuid:selectedTarget.uuid,damageFormula:formula,criticalSuccess:critical,success:true,attackResolved:true,parryResolved:false,damageRolled:false}:null;
    const extraPenalty=penalties.grapplePenalty?`<p>Handgemenge-Malus: −${penalties.grapplePenalty}</p>`:"";
    await post(actor,"Waffenloser Angriff",`W20 ${result} gegen ATN ${target} (Basis ${base} + AT-TP ${allocation} + Haltung ${stance} − Mali ${penalties.total||0} − Zusatzmali ${penalties.confusionExtra||0}). <strong>${critical?"KRITISCHER TREFFER":result===20?"KRITISCHER MISSERFOLG":success?"ANGRIFF GELUNGEN":"ANGRIFF MISSGLÜCKT"}</strong>${extraPenalty}${damage?`<p>Schaden: ${damage.total}${critical?" (kritisch verdoppelt)":""}</p>`:""}${selfDamage?`<p>Eigenschaden durch fehlenden Handschutz: ${selfDamage.total}</p>`:""}${success&&wasGrappled?"<p>Handgemenge beendet.</p>":""}${sportWarning?`<p>${esc(sportWarning)}</p>`:""}${selectedTarget&&success?`<p>Ziel: ${esc(selectedTarget.name)}. Rechtsklick auf diese Nachricht für Parade oder Schaden.</p>`:""}`,[attack,...(damage?[damage]:[]),...(selfDamage?[selfDamage]:[])],meta);
  }},cancel:{label:"Abbrechen"}}},{width:480}).render(true);
}

export async function openUnarmedParry(actor){
  if(!actor||actor.type!=="character")return;
  const ringen=actor.items.find(i=>i.type==="ability"&&/ringen\/faustkampf/i.test(i.name));const sport=actor.items.find(i=>i.type==="ability"&&/kampfsport/i.test(i.name));
  const defaultStyle=effectiveTalentValue(ringen)>0?"ringen":effectiveTalentValue(sport)>0?"sport":"none";
  const defaultParry=defaultStyle==="ringen"?effectiveTalentValue(ringen):defaultStyle==="sport"?effectiveTalentValue(sport):0;
  const content=`<form><label>Waffenloses Talent</label><select name="style"><option value="none" ${defaultStyle==="none"?"selected":""}>Ohne Talent</option>${ringen?`<option value="ringen" ${defaultStyle==="ringen"?"selected":""}>Ringen / Faustkampf</option>`:""}${sport?`<option value="sport" ${defaultStyle==="sport"?"selected":""}>Kampfsport</option>`:""}</select><label>Talentpunkte auf Angriff</label><input name="attackAllocation" type="number" min="0" value="0"><label>Talentpunkte auf Parade</label><input name="allocation" type="number" min="0" value="${defaultParry}"></form>`;
  new Dialog({title:`Waffenlose Parade · ${actor.name}`,content,buttons:{roll:{label:"Parade würfeln",callback:async html=>{
    const f=html[0]?.querySelector("form")??html.querySelector?.("form");const style=f?.elements.style.value??"none";const talent=style==="ringen"?ringen:style==="sport"?sport:null;const allocation=Math.max(0,Number(f?.elements.allocation.value)||0);const attackAllocation=Math.max(0,Number(f?.elements.attackAllocation.value)||0);if(talent&&allocation+attackAllocation!==effectiveTalentValue(talent)){ui.notifications.warn(`Angriffs- und Paradepunkte müssen den Talentwert vollständig verteilen (${allocation+attackAllocation} / ${effectiveTalentValue(talent)}).`);return;} if(!talent&&(allocation!==0||attackAllocation!==0)){ui.notifications.warn("Ohne Ringen/Kampfsport dürfen keine Talentpunkte auf die waffenlose Parade verteilt werden.");return;}
    const penalties=actor._getTearsCheckPenalty?.()||{total:0,confusionExtra:0,panic:false};if(penalties.panic){ui.notifications.warn("Bei Panik sind keine Prüfungen möglich.");return;}
    const reservation=await registerTearsParryAttempt(actor);if(!reservation.allowed){ui.notifications.warn(`Das Parade-Kontingent ist für diese Kampfrunde bereits ausgeschöpft (${reservation.used}/${reservation.limit||"∞"}).`);return;}
    const target=Math.max(0,(Number(actor.combatData?.pa)||0)+allocation+(Number(actor.system?.attributes?.combat?.parryModifier)||0)-penalties.total-(penalties.confusionExtra||0));const die=await rollD("1d20");const result=Number(die.total);const success=result===1||(result!==20&&result<=target);
    await post(actor,"Waffenlose Parade",`W20 ${result} gegen PA ${target} (PA-TP ${allocation}; Haltung ${Number(actor.system?.attributes?.combat?.parryModifier)||0}; Mali ${penalties.total||0}). <strong>${result===1?"KRITISCHER PARADEERFOLG":result===20?"KRITISCHER PARADEMISSERFOLG":success?"Parade gelungen":"Parade misslungen"}</strong><p>Paraden in dieser Kampfrunde: ${reservation.limit===0?`${reservation.used} (unbegrenzt)`:`${reservation.used}/${reservation.limit}`}</p>`,[die]);
    ui.combat?.render?.();
  }},cancel:{label:"Abbrechen"}}},{width:420}).render(true);
}

export async function openTearsRuleTools(actor){
  if(!actor)return;
  const buttons={rest:{label:"Schlaf / Regeneration",callback:()=>openTearsRestDialog(actor)},calm:{label:"Beruhigen / Angst lindern",callback:()=>openTearsCalmDialog(actor)},unarmed:{label:"Waffenloser Angriff",callback:()=>openUnarmedAttack(actor)},unarmedParry:{label:"Waffenlose Parade",callback:()=>openUnarmedParry(actor)}};
  if(game.user.isGM) buttons.gm={label:"SL-Probe / Modifikator",callback:()=>openTearsGMCheckDialog(actor)};
  new Dialog({title:`T.E.A.R.S. Regelwerk-Werkzeuge · ${actor.name}`,content:"<p>Regelaktionen für Regeneration, Beruhigen, Modifikatoren und waffenlosen Kampf.</p>",buttons:{...buttons,cancel:{label:"Schließen"}}},{width:460}).render(true);
}

let tearsCombatCounterHooksInstalled = false;

export function installTearsCombatCounter(){
  if (tearsCombatCounterHooksInstalled) return;
  tearsCombatCounterHooksInstalled = true;

  const rerender = () => ui.combat?.render?.();
  const renderBar = async (app, html) => {
    const host = html instanceof HTMLElement ? html : html?.[0];
    if (!host || !game.user.isGM) return;
    host.querySelector(".tears-combat-counter")?.remove();
    const combat = game.combat;
    if (!combat) return;

    const round = Number(combat.round) || 0;
    let lastAutoRound = combat.getFlag("tears", "lastAutoRound");
    if (lastAutoRound === undefined || lastAutoRound === null) {
      lastAutoRound = round;
      await combat.setFlag("tears", "lastAutoRound", round);
    }

    const counter = Number(combat.getFlag("tears", "counter") ?? 0);
    const parryLimit = Number(game.settings.get("tears", "parriesPerRound") ?? 1);
    const bar = document.createElement("section");
    bar.className = "tears-combat-counter";
    bar.innerHTML = `
      <div class="tears-counter-head">
        <strong>Foundry-Runde: <span>${round}</span></strong>
        <strong>T.E.A.R.S.-Kampfzähler: <span data-counter-value>${counter}</span></strong>
      </div>
      <div class="tears-counter-controls">
        <button type="button" data-next-ini></button>
        <button type="button" data-tears-counter>+1 manuell</button>
        <button type="button" data-tears-counter-reset>Zurücksetzen</button>
      </div>
      <div class="tears-counter-due"></div>
      <div class="tears-parry-usage"></div>`;

    const upcoming=nextInitiative(combat,counter);
    const nextButton=bar.querySelector("[data-next-ini]");
    nextButton.disabled=!upcoming.due.length;
    nextButton.textContent=upcoming.due.length ? "→ "+upcoming.next+" · "+upcoming.due.map(c=>c.name).join(", ") : "INI festlegen";
    nextButton.addEventListener("click",async()=>{
      await combat.setFlag("tears","counter",upcoming.next);
      rerender();
    });
    const dueNames = combat.combatants
      .filter(c => !c.defeated && Number(c.initiative) > 0 && counter > 0 && counter % Number(c.initiative) === 0)
      .sort((a,b)=>(b.actor?.system.attributes.kk??0)-(a.actor?.system.attributes.kk??0)).map(c => c.name);
    bar.querySelector(".tears-counter-due").textContent = dueNames.length
      ? `Nach INI-Vielfachen fällig: ${dueNames.join(", ")}`
      : "Keine zusätzliche INI-Aktion bei diesem Zählerstand.";

    const characterCombatants = combat.combatants.filter(c => c.actor?.type === "character");
    bar.querySelector(".tears-parry-usage").textContent = characterCombatants.length
      ? `Paraden in Runde ${round} (${parryLimit === 0 ? "unbegrenzt" : `max. ${parryLimit}`}): ${characterCombatants.map(c => formatTearsParryStatus(c.actor, combat)).join(" · ")}`
      : `Paraden je Runde: ${parryLimit === 0 ? "unbegrenzt" : parryLimit}`;

    bar.querySelector("[data-tears-counter]").addEventListener("click", async () => {
      const current = Number(combat.getFlag("tears", "counter") ?? 0);
      await combat.setFlag("tears", "counter", current + 1);
      rerender();
    });
    bar.querySelector("[data-tears-counter-reset]").addEventListener("click", async () => {
      await combat.setFlag("tears", "counter", 0);
      await combat.setFlag("tears", "lastAutoRound", Number(combat.round) || 0);
      rerender();
    });

    const list = host.querySelector(".directory-list") ?? host.querySelector(".combat-tracker") ?? host;
    list.prepend(bar);
  };

  Hooks.on("renderCombatTracker", (app, html) => {
    renderBar(app, html).catch(error => console.error("T.E.A.R.S. | Kampftracker konnte nicht aktualisiert werden", error));
  });

  // Reset the custom count on a new combat. The native Foundry tracker remains
  // responsible for moving to the next round after the last combatant passes.
  Hooks.on("combatStart", async combat => {
    if (!game.user.isGM || !combat) return;
    await combat.setFlag("tears", "counter", 0);
    await combat.setFlag("tears", "lastAutoRound", Number(combat.round) || 0);
    rerender();
  });

  // Mirror every native round advance to the T.E.A.R.S. action counter.
  Hooks.on("updateCombat", async (combat, changed) => {
    if (!game.user.isGM || !combat || !Object.prototype.hasOwnProperty.call(changed ?? {}, "round")) return;
    const currentRound = Number(combat.round) || 0;
    const storedRound = combat.getFlag("tears", "lastAutoRound");
    const previousRound = storedRound === undefined || storedRound === null
      ? Math.max(0, currentRound - 1)
      : Number(storedRound) || 0;
    const delta = currentRound - previousRound;

    if (delta > 0) {
      const currentCounter = Number(combat.getFlag("tears", "counter") ?? 0);
      await combat.setFlag("tears", "counter", currentCounter + delta);
    }
    await combat.setFlag("tears", "lastAutoRound", currentRound);
    rerender();
  });

  Hooks.on("updateActor", actor => {
    if (game.user.isGM && actor.getFlag("tears", "parryTracker")) rerender();
  });

  // Combat flags are deleted with the Combat document itself. Do not call
  // unsetFlag after deleteCombat: Foundry has already removed that document
  // from CombatEncounters and will reject a late update by its former ID.
}

import { armorSlot, hasBayonet } from "./encounter.mjs";

export function combatOverview(actor, status) {
  const regions = {head:"Kopf",torso:"Oberkörper",arms:"Arme",hands:"Hände",hips:"Hüfte",legs:"Beine",feet:"Füße"};
  const armor = actor.items.filter(i=>i.type==="armor" && i.system.equipped).map(i=>({
    name:i.name,zone:regions[armorSlot(i)] || "Sonstiges",value:Number(i.system.armor)||0
  }));
  const parrySpent=!!status.round && !status.allowed;
  return {combatArmor:armor, combatRound:status.round, parrySpent,
    paLabel:!status.round ? "Außerhalb des Kampfes" : status.limit ? `${status.remaining} von ${status.limit} PA frei` : "PA unbegrenzt"};
}

export function damageForWeapon(actor, weapon) {
  const w=weapon.system;
  const firearm=String(w.weaponCategory??"").startsWith("firearm-") || /^Schusswaffen\b/i.test(w.weaponType??"");
  const bayonet=actor.getFlag("tears","grappledBy") && firearm && w.attackMode==="ranged" && hasBayonet(actor,weapon);
  return (bayonet && w.bayonetFormula?.trim()) || w.formula?.trim() || "1W6";
}

// Only the open sheet changes. The campaign and normal window preferences stay intact.
export function switchCombatView(sheet, active) {
  if (active===sheet._compactMode) return;
  if (active) {
    const {left,top,width,height}=sheet.position;
    sheet._regularView={tab:sheet._activeTab,left,top,width,height};
  }
  const saved=sheet._regularView;
  sheet._compactMode=active;
  sheet.element.classList.toggle("dossier-compact",active);
  sheet._activateTab(active ? (sheet.document.type==="npc"?"details":"combat") : saved?.tab || "details");
  const button=sheet.element.querySelector(".fd-combat-switch");
  if(button) paintCombatSwitch(button,active);
  if(!saved) return;
  const width=Math.min(Number(saved.width)||1120,active?900:Infinity,window.innerWidth-24);
  const height=Math.min(Number(saved.height)||760,active?610:Infinity,window.innerHeight-32);
  const left=Math.max(8,Math.min(saved.left??8,window.innerWidth-width-8));
  const top=Math.max(8,Math.min(saved.top??8,window.innerHeight-height-8));
  sheet.setPosition({width,height,left,top});
  if (!active) sheet._regularView=null;
}
export function paintCombatSwitch(button,active) {
  button.setAttribute("aria-pressed",String(active));
  button.textContent=active?"Zurück zum Bogen":"Kampfansicht";
  button.title=active?"Vorherigen Reiter wieder öffnen":"Lebensenergie, Abwehr und Angriffe anzeigen";
}

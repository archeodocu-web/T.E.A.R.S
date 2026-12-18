import { getTearsGalleryEntries } from "./image-gallery.mjs";

import { MONSTERS as ARCHETYPES } from "./compendium-setup.mjs";

// Eigene Hausregel-Balancingbereiche, keine offiziellen Werte aus dem Regelbuch.
const LEVEL_RANGES = {
  1: { hp:[10,20], at:[8,9], pa:[0,2], ranged:[0,0], ini:[5,10], melee:"1W6-2", rangedDamage:"" },
  2: { hp:[18,30], at:[10,14], pa:[1,3], ranged:[0,0], ini:[8,13], melee:"1W6", rangedDamage:"" },
  3: { hp:[28,45], at:[12,15], pa:[2,5], ranged:[0,9], ini:[6,11], melee:"1W6+2", rangedDamage:"1W6" },
  4: { hp:[45,75], at:[15,18], pa:[3,7], ranged:[0,8], ini:[5,10], melee:"2W6", rangedDamage:"1W6+2" },
  5: { hp:[75,115], at:[15,18], pa:[5,10], ranged:[0,12], ini:[5,12], melee:"2W6+3", rangedDamage:"2W6" }
};

const rand = ([min, max]) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = values => values[Math.floor(Math.random() * values.length)];

async function ensureActorFolder(level) {
  const rootName = "T.E.A.R.S. – Erstellte NPCs";
  let root = game.folders?.find(folder => folder.type === "Actor" && folder.name === rootName && !folder.folder);
  if (!root) root = await Folder.create({ name: rootName, type: "Actor", sorting: "a", color: "#53616b" });
  const childName = `Level ${level}`;
  let child = game.folders?.find(folder => folder.type === "Actor" && folder.name === childName && (folder.folder?.id === root.id || folder.folder === root.id));
  if (!child) child = await Folder.create({ name: childName, type: "Actor", folder: root.id, sorting: "a" });
  return child;
}

function createNPCData({ archetype, level, image, folderId, suffix = "" }) {
  const range = LEVEL_RANGES[level];
  const hp = rand(range.hp);
  const meleeAttack = rand(range.at);
  const rangedAttack = archetype.name === "Spucker" ? rand([6, 10]) : archetype.name === "Boss-Monstrum" ? rand([8, 12]) : 0;
  const parry = rand(range.pa);
  const initiative = rand(range.ini);
  const name = `${archetype.name}${suffix ? ` ${suffix}` : ""} (Level ${level})`;
  return {
    name,
    type: "npc",
    prototypeToken: {actorLink:false},
    img: image,
    folder: folderId,
    flags: { tears: { galleryCategory: archetype.gallery, generatedMonster: true } },
    system: {
      attributes: {
        health: { value: hp, max: hp },
        mentalHealth: { value: 0, max: 0 },
        combat: {
          attackMelee: meleeAttack,
          attackRanged: rangedAttack,
          parry,
          initiative,
          attackModifier: 0,
          parryModifier: 0
        }
      },
      details: {
        background: "Automatisch generierter Gegner. Werte sind Hausregel-Vorschläge und können durch die Spielleitung angepasst werden.",
        appearance: archetype.description,
        profession: "Gegner"
      },
      npc: {
        level,
        archetype: archetype.name,
        meleeDamage: range.melee,
        rangedDamage: rangedAttack > 0 ? (range.rangedDamage || "1W6") : "",
        specialName: archetype.special,
        specialDescription: archetype.description,
        movement: level === 2 ? "Schnell" : level === 1 && archetype.gallery === "tiere" ? "Sehr schnell" : "Normal",
        notes: "Automatisch gewürfelte Hausregel-Werte. Die Spielleitung kann Werte, Schaden, Bild und Sonderfähigkeit jederzeit bearbeiten. Angriffe würfeln mit den eigenen NPC-AT-Werten."
      }
    }
  };
}

/** Freeze a preview until the user deliberately changes a selection. */
export function draftGroup(name, level, count, fixed=false) {
  const chosen = ARCHETYPES.find(a => a.name === name);
  level = chosen?.level ?? Math.max(1,Math.min(5,Math.trunc(Number(level))||1));
  const candidates = ARCHETYPES.filter(a => a.level===level);
  return Array.from({length:Math.max(1,Math.min(10,Math.trunc(Number(count))||1))}, (_,index)=>{
    const archetype=chosen || pick(candidates);
    const images=getTearsGalleryEntries(archetype.gallery).filter(i=>
      archetype.gallery !== "tiere" || (archetype.name==="Tote Katze" ? /katze/i : /hund/i).test(i.path));
    const image=fixed ? archetype.image : pick(images)?.path || archetype.image;
    const data=createNPCData({ archetype, level, image, folderId:null, suffix:count>1?String(index+1):"" });
    if (fixed) {
      data.system.attributes.health={value:archetype.hp,max:archetype.hp};
      Object.assign(data.system.attributes.combat,{attackMelee:archetype.at,attackRanged:archetype.ranged,parry:archetype.pa,initiative:archetype.ini});
      Object.assign(data.system.npc,{meleeDamage:archetype.melee,rangedDamage:archetype.rangedDamage,notes:"Werte aus dem Systemprofil."});
    }
    data.system.npc.movement=archetype.movement;
    return data;
  });
}

export function generatorMarkup() {
  return `<form class="outbreak">
    <div class="out-head"><img src="systems/tears/assets/field/tears.png" alt="T.E.A.R.S."><h2>Gegnerarchiv</h2><span>08 Profile</span></div>
    <div class="out-layout"><div>
      <div class="out-choices"><label>Gefahrenstufe<select name="level"><option value="">Alle Stufen</option>${[1,2,3,4,5].map(n=>`<option value="${n}">Stufe ${n}</option>`).join("")}</select></label>
      <button type="button" data-random><i class="fas fa-shuffle"></i> Zufall</button></div>
      <div class="out-types">${ARCHETYPES.map(a=>`<button type="button" data-species="${a.name}" data-level="${a.level}"><img src="${a.image}" alt=""><span>${a.name}<small>Stufe ${a.level}</small></span></button>`).join("")}</div>
    </div>
    <section class="out-preview" aria-live="polite"></section></div>
    <div class="out-options"><label>Anzahl <input type="number" min="1" max="10" step="1" name="count" value="1"></label>
    <label>Werte <select name="source"><option value="roll">Auswürfeln</option><option value="fixed">Systemprofil</option></select></label>
    <button type="button" data-reroll><i class="fas fa-dice"></i> Neu würfeln</button></div>
    <div class="out-summary"></div><small>Gefahrenstufen und Werte sind Hausregeln. Sonderfolgen legt die Spielleitung fest.</small>
  </form>`;
}

export function bindGenerator(form) {
  let name="Schlurfer", draft=[];
  const {level,count,source}=form.elements;
  const refresh=()=>{
    for(const b of form.querySelectorAll("[data-species]")){
      b.hidden=!!level.value && b.dataset.level!==level.value;
      b.setAttribute("aria-pressed",String(name===b.dataset.species));
    }
    const tier=Number(level.value)|| (name ? 1 : rand([1,5]));
    draft=draftGroup(name,tier,count.value,source.value==="fixed");
    const a=draft[0], stats=a.system.attributes.combat, npc=a.system.npc;
    form.querySelector("[data-random]").setAttribute("aria-pressed",String(!name));
    form.querySelector("[data-reroll]").disabled=!!name && source.value==="fixed";
    form.querySelector(".out-preview").innerHTML=`
      <div class="out-portrait"><img src="${a.img}" alt=""><span>Stufe ${npc.level}</span></div>
      <h3>${npc.archetype}</h3>
      <div class="out-stats">${[["LE",a.system.attributes.health.max],["ATN",stats.attackMelee],["ATD",stats.attackRanged||"–"],["PA",stats.parry],["INI",stats.initiative]].map(([k,v])=>`<span>${k}<b>${v}</b></span>`).join("")}</div>
      <p><b>${npc.specialName}</b> · ${npc.meleeDamage}${npc.rangedDamage?" / "+npc.rangedDamage:""}</p><small>${npc.specialDescription}</small>`;
    form.querySelector(".out-summary").textContent=draft.length===1?"Ein Gegner · "+npc.movement:
      draft.length+" Gegner · "+draft.reduce((sum,d)=>sum+d.system.attributes.health.max,0)+" LE gesamt · "+draft.map(d=>d.system.npc.archetype+" ("+d.system.attributes.health.max+")").join(", ");
  };
  form.addEventListener("click",event=>{
    const button=event.target.closest("button"); if(!button) return;
    if(button.dataset.species) name=button.dataset.species;
    if(button.hasAttribute("data-random")) name="";
    refresh();
  });
  level.addEventListener("change",()=>{name=ARCHETYPES.find(a=>!level.value||a.level===Number(level.value)).name;refresh();});
  count.addEventListener("input",refresh);
  count.addEventListener("change",()=>{count.value=draft.length;});
  source.addEventListener("change",refresh);
  refresh();
  return ()=>draft;
}
export function openTearsNPCGenerator() {
  let getDraft, saving=false;
  const DialogClass=globalThis.foundry?.appv1?.api?.Dialog ?? globalThis.Dialog;
  new DialogClass({
    title:"T.E.A.R.S. · Gegnerarchiv",
    content:generatorMarkup(),
    render:html=>{getDraft=bindGenerator((html[0]??html).querySelector(".outbreak"));},
    buttons:{
      create:{label:"Gruppe erstellen",icon:'<i class="fas fa-plus"></i>',callback:async()=>{
        if (saving || !getDraft) return;
        saving=true;
        try {
          const group=getDraft();
          const folder=await ensureActorFolder(group[0].system.npc.level);
          const created=await Actor.createDocuments(group.map(d=>({...d,folder:folder.id})));
          created[0]?.sheet.render(true);
          ui.notifications.info(`${created.length} Gegner unter „T.E.A.R.S. – Erstellte NPCs / ${folder.name}“ angelegt.`);
        } catch(error) {
          console.error(error);
          ui.notifications.error("Gegner konnten nicht angelegt werden. Bitte Berechtigungen prüfen.");
        } finally { saving=false; }
      }},
      cancel:{label:"Abbrechen"}
    }, default:"create"
  },{width:Math.min(860,window.innerWidth-24),height:"auto",resizable:true}).render(true);
}

export function installTearsNPCGeneratorButton() {
  const add = (app, html) => {
    const root = html instanceof HTMLElement ? html : html?.[0] instanceof HTMLElement ? html[0] : document.querySelector("#actors");
    const directory = root?.id === "actors" ? root : root?.querySelector?.("#actors") ?? document.querySelector("#actors");
    if (!directory || directory.querySelector("[data-tears-npc-launch]")) return;
    const header = directory.querySelector(".directory-header .header-actions") ?? directory.querySelector(".directory-header");
    if (!header) return;
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.tearsNpcLaunch = "true";
    button.className = "tears-builder-launch";
    button.innerHTML = '<i class="fas fa-skull" aria-hidden="true"></i><span>NPC-Generator</span>';
    button.addEventListener("click", openTearsNPCGenerator);
    header.append(button);
  };
  Hooks.on("renderActorDirectory", add);
  Hooks.on("renderActorDirectoryV2", add);
  add(null, document.querySelector("#actors"));
  if (game.tears) game.tears.openNPCGenerator = openTearsNPCGenerator;
}

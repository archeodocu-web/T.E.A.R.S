import { legacyMonsterNameChanges } from "../helpers/legacy-monster-names.mjs";
/**
 * T.E.A.R.S. compendium bootstrap.
 * Creates real, persistent World Compendium packs and keeps monster entries in
 * nested Level 1-5 folders inside the Monster Compendium pack.
 */
const MONSTER_PACK_NAME = "tears-monsters";
const RULEBOOK_PACK_NAME = "tears-rulebook";
const RULEBOOK_LABEL = "T.E.A.R.S. – Regelwerk";
const MONSTER_LABEL = "T.E.A.R.S. – Monster-Kompendium";
const ROOT_COMPENDIUM_FOLDER = "T.E.A.R.S.";
const ASSET = (path) => `systems/tears/assets/gallery/${path}`;

const MONSTERS = [
  { name: "Schlurfer", level: 1, legacyNames: ["Slowfer"], gallery: "schlurfer", image: ASSET("monsters/schlurfer/schlurfer_01.webp"), special: "Zäher Griff", description: "Langsamer Trauernder. Bei erfolgreichem Folgeangriff kann er das Ziel nach den T.E.A.R.S.-Regeln ins Handgemenge ziehen.", hp: 17, at: 8, ranged: 0, pa: 1, ini: 6, melee: "1W6-2", rangedDamage: "", movement: "Langsam" },
  { name: "Toter Hund", level: 1, gallery: "tiere", image: ASSET("monsters/tiere/toter_hund_01.webp"), special: "Anspringen", description: "Schwacher tierischer Gegner. Kann ein Ziel anspringen und nach Entscheidung der Spielleitung zu Fall bringen.", hp: 12, at: 8, ranged: 0, pa: 1, ini: 10, melee: "1W6-2", rangedDamage: "", movement: "Schnell" },
  { name: "Tote Katze", level: 1, gallery: "tiere", image: ASSET("monsters/tiere/katze_infiziert.webp"), special: "Kratzen", description: "Kleiner, schneller tierischer Gegner.", hp: 8, at: 9, ranged: 0, pa: 2, ini: 12, melee: "1W6-3", rangedDamage: "", movement: "Sehr schnell" },
  { name: "Läufer", level: 2, gallery: "laeufer", image: ASSET("monsters/laeufer/laeufer_01.webp"), special: "Hetzen", description: "Schneller Trauernder. Kann sich rasch nähern; situative Vorteile legt die Spielleitung fest.", hp: 24, at: 12, ranged: 0, pa: 2, ini: 12, melee: "1W6", rangedDamage: "", movement: "Schnell" },
  { name: "Fettbrocken", level: 3, legacyNames: ["Fat Clot"], gallery: "fettbrocken", image: ASSET("monsters/fettbrocken/fettbrocken_01.webp"), special: "Body Slam", description: "Massiger Spezialgegner. Wuchtiger Nahkampfangriff, der ein Ziel nach Entscheidung der Spielleitung zu Fall bringen kann.", hp: 38, at: 13, ranged: 0, pa: 4, ini: 7, melee: "1W6+2", rangedDamage: "", movement: "Langsam" },
  { name: "Spucker", level: 3, gallery: "spucker", image: ASSET("monsters/spucker/spucker_01.webp"), special: "Ätzende Spucke", description: "Spezialgegner mit Fernkampfangriff. Bei Treffer verursacht die Spucke den eingetragenen Fernkampfschaden; den zusätzlichen ätzenden Effekt legt die Spielleitung fest.", hp: 34, at: 12, ranged: 8, pa: 3, ini: 8, melee: "1W6", rangedDamage: "1W6", movement: "Normal" },
  { name: "Monstrosität", level: 4, gallery: "monstrositaet", image: ASSET("monsters/monstrositaet/monstrositaet_01.webp"), special: "Zermalmen", description: "Schwere Monstrosität mit massivem Nahkampfangriff.", hp: 58, at: 16, ranged: 0, pa: 6, ini: 6, melee: "2W6", rangedDamage: "", movement: "Normal" },
  { name: "Boss-Monstrum", level: 5, gallery: "boss", image: ASSET("monsters/boss/boss_01.webp"), special: "Bossfähigkeit", description: "Bossgegner. Besondere Aktionen und zusätzliche Effekte legt die Spielleitung fest.", hp: 92, at: 17, ranged: 11, pa: 8, ini: 9, melee: "2W6+3", rangedDamage: "2W6", movement: "Variabel" }
];

const LEVEL_FOLDERS = {
  1: "Level 1 – Schwache Gegner",
  2: "Level 2 – Läufer",
  3: "Level 3 – Spezialgegner",
  4: "Level 4 – Monstrositäten",
  5: "Level 5 – Bossmonster"
};

const OWNERSHIP = {
  PLAYER: "OBSERVER",
  TRUSTED: "OBSERVER",
  ASSISTANT: "OWNER",
  GAMEMASTER: "OWNER"
};

function actorData(monster, folderId) {
  return {
    name: `${monster.name} (Level ${monster.level})`,
    type: "npc",
    img: monster.image,
    folder: folderId,
    flags: { tears: { galleryCategory: monster.gallery, monsterTemplate: true, source: "T.E.A.R.S. Monster-Kompendium" } },
    system: {
      attributes: {
        health: { value: monster.hp, max: monster.hp },
        mentalHealth: { value: 0, max: 0 },
        combat: {
          attackMelee: monster.at,
          attackRanged: monster.ranged,
          parry: monster.pa,
          initiative: monster.ini,
          attackModifier: 0,
          parryModifier: 0
        }
      },
      details: {
        background: "Vorlage aus dem T.E.A.R.S. Monster-Kompendium. Werte sind Hausregel-Vorschläge und können durch die Spielleitung angepasst werden.",
        appearance: monster.description,
        profession: "Gegner"
      },
      npc: {
        level: monster.level,
        archetype: monster.name,
        meleeDamage: monster.melee,
        rangedDamage: monster.rangedDamage,
        specialName: monster.special,
        specialDescription: monster.description,
        movement: monster.movement,
        notes: "Nicht-offizielle Gegnerwerte / Balancing-Vorschlag. Die Spielleitung kann alle Werte bearbeiten. Angriffe würfeln mit den eigenen NPC-AT-Werten."
      }
    }
  };
}

async function ensureCompendiumRootFolder() {
  let folder = game.folders?.find(entry => entry.type === "Compendium" && entry.name === ROOT_COMPENDIUM_FOLDER);
  if (!folder) {
    folder = await Folder.create({
      name: ROOT_COMPENDIUM_FOLDER,
      type: "Compendium",
      sorting: "a",
      color: "#53616b"
    });
  }
  if (!folder) throw new Error("Der T.E.A.R.S.-Kompendiumordner konnte nicht angelegt werden.");
  return folder;
}

async function getOrCreateWorldPack(name, label, type) {
  let pack = game.packs.get(`world.${name}`);
  if (pack) return pack;
  try {
    return await CompendiumCollection.createCompendium({
      name,
      label,
      type,
      package: "world",
      system: type === "Actor" ? "tears" : undefined,
      private: false
    });
  } catch (error) {
    pack = game.packs.get(`world.${name}`);
    if (pack) return pack;
    throw error;
  }
}

async function ensurePackFolder(pack, name) {
  let folder = pack.folders?.getName(name);
  if (folder) return folder;
  const created = await Folder.createDocuments([{ name, type: pack.documentName, sorting: "a" }], { pack: pack.collection });
  folder = created?.[0] ?? pack.folders?.getName(name);
  if (!folder) throw new Error(`Compendium-Unterordner konnte nicht angelegt werden: ${name}`);
  return folder;
}

async function seedMonsterPack(pack) {
  await pack.configure({ locked: false, ownership: OWNERSHIP });
  await pack.getIndex({ fields: ["name", "folder"] });
  const folders = {};
  for (const [level, name] of Object.entries(LEVEL_FOLDERS)) folders[level] = await ensurePackFolder(pack, name);

  const existingDocs = await pack.getDocuments();
  // Repair the stored archetype and description even if the display name was
  // already translated by an earlier version.
  for (const doc of existingDocs) {
    const changes = legacyMonsterNameChanges(doc);
    if (Object.keys(changes).length) await doc.update(changes);
  }
  const byName = new Map(existingDocs.map(doc => [doc.name, doc]));
  const createData = [];
  for (const monster of MONSTERS) {
    const name = `${monster.name} (Level ${monster.level})`;
    let existing = byName.get(name);
    // Rename earlier English/temporary entries in-place so compendium users do not get duplicates.
    if (!existing) {
      for (const legacyName of (monster.legacyNames ?? [])) {
        existing = byName.get(`${legacyName} (Level ${monster.level})`);
        if (existing) break;
      }
    }
    if (existing) {
      if (existing.name !== name) await existing.update({ name });
      byName.set(name, existing);
      continue;
    }
    createData.push(actorData(monster, folders[monster.level].id));
  }
  if (createData.length) await Actor.createDocuments(createData, { pack: pack.collection });

  // Keep old/renamed entries in the right Level folder based on their saved NPC data.
  const allDocs = await pack.getDocuments();
  for (const doc of allDocs) {
    const level = Math.min(5, Math.max(1, Number(doc.system?.npc?.level) || 1));
    const folder = folders[level];
    if (folder && doc.folder?.id !== folder.id) await doc.update({ folder: folder.id });
    if (doc.type === "npc" && !doc.getFlag("tears", "galleryCategory")) {
      const match = MONSTERS.find(m => doc.name.toLocaleLowerCase("de").includes(m.name.toLocaleLowerCase("de")));
      if (match) await doc.setFlag("tears", "galleryCategory", match.gallery);
    }
  }
  await pack.getIndex({ fields: ["name", "folder"] });
  await pack.configure({ locked: true, ownership: OWNERSHIP });
}

async function seedRulebookPack(pack) {
  await pack.configure({ locked: false, ownership: OWNERSHIP });
  await pack.getIndex({ fields: ["name"] });
  if (!pack.index.contents.some(entry => entry.name === "T.E.A.R.S. – Vollständiges Regelwerk")) {
    const pdfPath = "systems/tears/assets/rulebook/T.E.A.R.S.-Regelwerk.pdf";
    const journal = await JournalEntry.create({
      name: "T.E.A.R.S. – Vollständiges Regelwerk",
      img: "icons/sundries/books/book-red-exclamation.webp",
      pages: [{
        name: "Regelwerk (vollständiges PDF)",
        type: "text",
        text: {
          format: 1,
          content: `<h2>T.E.A.R.S. – Regelwerk</h2>
<p>Dies ist das vollständige Original-Regelwerk als PDF. Es enthält alle 23 eingescannten PDF-Seiten mit den gedruckten Regelwerksseiten 6 bis 47.</p>
<p><a href="${pdfPath}" target="_blank" rel="noopener">Vollständiges T.E.A.R.S.-Regelwerk als PDF öffnen</a></p>
<p><strong>Inhalt laut Inhaltsverzeichnis:</strong></p>
<ul>
<li>Was ist Pen &amp; Paper?</li><li>Zur Welt und Das Virus</li><li>Grundlagen</li>
<li>Charakterwerte und Erstellung: Attribute, variable Attribute, Lebensenergie, geistige Gesundheit</li>
<li>Berufe, Berufsfelder und Hobbys</li><li>Talente, Sonderfähigkeiten und Spezifika</li>
<li>Talentprobe und Sonderregeln für Spielleiter</li>
<li>Kampfsystem: Attacke Nahkampf, Parade, Attacke Distanz, Initiative</li>
<li>Sonderregeln für Distanzwaffen, waffenlosen Kampf und Nahkampfwaffen</li>
<li>Kritische Treffer und Kampfregeln für Trauernde</li>
</ul>
<p>Hinweis: Das PDF ist ein Scan. Die Seiten können im PDF-Viewer vergrößert werden.</p>`
        }
      }]
    });
    try {
      await pack.importDocument(journal);
    } finally {
      await journal.delete();
    }
  }
  await pack.getIndex({ fields: ["name"] });
  await pack.configure({ locked: true, ownership: OWNERSHIP });
}

export async function initializeTearsCompendiums() {
  if (!game.user?.isGM) return;
  try {
    const rootFolder = await ensureCompendiumRootFolder();
    const monsterPack = await getOrCreateWorldPack(MONSTER_PACK_NAME, MONSTER_LABEL, "Actor");
    await monsterPack.configure({ folder: rootFolder.id });
    await seedMonsterPack(monsterPack);
    const rulebookPack = await getOrCreateWorldPack(RULEBOOK_PACK_NAME, RULEBOOK_LABEL, "JournalEntry");
    await rulebookPack.configure({ folder: rootFolder.id });
    await seedRulebookPack(rulebookPack);
    console.info("T.E.A.R.S. | Monster- und Regelwerk-Kompendium bereit.");
  } catch (error) {
    console.error("T.E.A.R.S. | Compendium setup failed:", error);
    ui.notifications?.error("T.E.A.R.S.: Die Kompendien konnten nicht vollständig eingerichtet werden. Details stehen in der Browser-Konsole.");
  }
}

export { MONSTERS, LEVEL_FOLDERS };

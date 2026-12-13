/** Shared, compact category icon gallery for T.E.A.R.S. items. */
const ITEM_ICON_ROOT = "systems/tears/ui/icons/svg/items/";

export const ITEM_ICON_CATALOG = [
  // Waffen – drei allgemeine Kategorien statt eines eigenen Bildes pro Waffe.
  { type: "weapon", name: "Nahkampfwaffe", slug: "melee", path: `${ITEM_ICON_ROOT}sword.svg` },
  { type: "weapon", name: "Fernwaffe", slug: "ranged", path: `${ITEM_ICON_ROOT}bow.svg` },
  { type: "weapon", name: "Schusswaffe", slug: "firearm", path: `${ITEM_ICON_ROOT}pistol.svg` },

  // Verbrauchsgüter
  { type: "consumable", name: "Nahrung", slug: "food", path: `${ITEM_ICON_ROOT}food.svg` },
  { type: "consumable", name: "Medizin und Erste Hilfe", slug: "medical", path: `${ITEM_ICON_ROOT}bandage.svg` },
  { type: "consumable", name: "Chemikalien und Flüssigkeiten", slug: "chemical", path: `${ITEM_ICON_ROOT}vial.svg` },

  // Schutz und Kleidung
  { type: "armor", name: "Rüstung / Brustschutz", slug: "armor", path: `${ITEM_ICON_ROOT}armor-vest.svg`, armorType: "vest", armorLocation: "torso" },
  { type: "armor", name: "Kopf- und Gesichtsschutz", slug: "headgear", path: `${ITEM_ICON_ROOT}helmet.svg`, armorType: "helmet", armorLocation: "head" },
  { type: "armor", name: "Handschuhe / Handschutz", slug: "gloves", path: `${ITEM_ICON_ROOT}gloves.svg`, armorType: "gloves", armorLocation: "hands" },
  { type: "armor", name: "Armschutz", slug: "armguards", path: `${ITEM_ICON_ROOT}armguards.svg`, armorType: "armguards", armorLocation: "arms" },
  { type: "armor", name: "Hüftschutz", slug: "hipguards", path: `${ITEM_ICON_ROOT}hipguards.svg`, armorType: "hipguards", armorLocation: "hips" },
  { type: "armor", name: "Schuhe", slug: "footwear", path: `${ITEM_ICON_ROOT}boots.svg`, armorType: "boots", armorLocation: "feet" },
  { type: "armor", name: "Beinschutz", slug: "legguards", path: `${ITEM_ICON_ROOT}legguards.svg`, armorType: "legguards", armorLocation: "legs" },
  { type: "armor", name: "Allgemeine Kleidung", slug: "general-clothing", path: `${ITEM_ICON_ROOT}shirt.svg`, armorType: "clothing", armorLocation: "torso" },
  { type: "armor", name: "Umhänge", slug: "cloaks", path: `${ITEM_ICON_ROOT}cloak.svg`, armorType: "cloak", armorLocation: "torso" },

  // Werkzeuge und Ausrüstung
  { type: "tool", name: "Handwerkzeug", slug: "hand-tool", path: `${ITEM_ICON_ROOT}hammer-tool.svg` },
  { type: "tool", name: "Mechanik und Technik", slug: "mechanics", path: `${ITEM_ICON_ROOT}gear.svg` },
  { type: "tool", name: "Optik und Beobachtung", slug: "optics", path: `${ITEM_ICON_ROOT}binoculars.svg` },
  { type: "tool", name: "Orientierung und Navigation", slug: "navigation", path: `${ITEM_ICON_ROOT}compass.svg` },
  { type: "tool", name: "Seile und Überleben", slug: "survival", path: `${ITEM_ICON_ROOT}rope.svg` },


  // Weitere allgemeine Oberkategorien (keine Einzelgegenstände)
  { type: "consumable", name: "Lebensmittelvorrat", slug: "food-supplies", path: `${ITEM_ICON_ROOT}food-supplies.svg` },
  { type: "consumable", name: "Trinkwasser", slug: "water", path: `${ITEM_ICON_ROOT}water.svg` },
  { type: "consumable", name: "Treibstoff", slug: "fuel", path: `${ITEM_ICON_ROOT}fuel.svg` },
  { type: "tool", name: "Licht und Beleuchtung", slug: "lighting", path: `${ITEM_ICON_ROOT}lighting.svg` },
  { type: "tool", name: "Kommunikation", slug: "communication", path: `${ITEM_ICON_ROOT}communication.svg` },
  { type: "tool", name: "Elektronik", slug: "electronics", path: `${ITEM_ICON_ROOT}electronics.svg` },
  { type: "item", name: "Camping und Schlafausrüstung", slug: "camping", path: `${ITEM_ICON_ROOT}camping.svg` },

  // Allgemeine Gegenstände
  { type: "item", name: "Dokumente und Wissen", slug: "documents", path: `${ITEM_ICON_ROOT}book-cover.svg` },
  { type: "item", name: "Behälter und Taschen", slug: "containers", path: `${ITEM_ICON_ROOT}backpack.svg` },
  { type: "item", name: "Wertgegenstände", slug: "valuables", path: `${ITEM_ICON_ROOT}gem.svg` },
  { type: "item", name: "Geld und Zahlungsmittel", slug: "currency", path: `${ITEM_ICON_ROOT}coin.svg` },
  { type: "item", name: "Freizeit und Kultur", slug: "leisure", path: `${ITEM_ICON_ROOT}playing-cards.svg` },
  { type: "item", name: "Zeitmesser", slug: "timekeeping", path: `${ITEM_ICON_ROOT}hourglass.svg` },
  { type: "item", name: "Persönliche Gegenstände", slug: "personal", path: `${ITEM_ICON_ROOT}amulet.svg` },
  { type: "item", name: "Sonstige Gegenstände", slug: "misc", path: `${ITEM_ICON_ROOT}box.svg` }
];

const DEFAULT_ITEM_ICONS = {
  weapon: `${ITEM_ICON_ROOT}sword.svg`,
  consumable: `${ITEM_ICON_ROOT}vial.svg`,
  armor: `${ITEM_ICON_ROOT}armor-vest.svg`,
  tool: `${ITEM_ICON_ROOT}hammer-tool.svg`,
  item: `${ITEM_ICON_ROOT}box.svg`,
  ability: "systems/tears/ui/icons/svg/brainstorm.svg",
  magic: "systems/tears/ui/icons/svg/brainstorm.svg"
};

const LEGACY_ICON_CATEGORIES = {
  weapon: {
    pistol: "pistol.svg", revolver: "pistol.svg", musket: "pistol.svg",
    bow: "bow.svg", crossbow: "bow.svg", arrow: "bow.svg", slingshot: "bow.svg",
    dart: "bow.svg", javelin: "bow.svg", "throwing-knife": "sword.svg"
  },
  consumable: {
    food: "food.svg", bread: "food.svg", cheese: "food.svg", "chicken-leg": "food.svg",
    "meat-leg": "food.svg", pear: "food.svg", mushroom: "food.svg", "stew-bowl": "food.svg",
    bandage: "bandage.svg", "medicine-jar": "bandage.svg", syringe: "bandage.svg",
    "salve-jar": "bandage.svg", antidote: "bandage.svg"
  },
  armor: {
    helmet: "helmet.svg", hood: "helmet.svg", "face-mask": "helmet.svg", "chain-coif": "helmet.svg",
    gloves: "gloves.svg", gauntlets: "gloves.svg", "hand-guards": "gloves.svg",
    armguards: "armguards.svg", bracers: "armguards.svg", "arm-guards": "armguards.svg",
    hipguards: "hipguards.svg", "hip-guards": "hipguards.svg", belt: "hipguards.svg",
    boots: "boots.svg", shoes: "boots.svg", greaves: "legguards.svg", "knee-pads": "legguards.svg", legguards: "legguards.svg",
    clothing: "shirt.svg", shirt: "shirt.svg", clothes: "shirt.svg", cloak: "cloak.svg", cape: "cloak.svg"
  },
  tool: {
    binoculars: "binoculars.svg", telescope: "binoculars.svg", "magnifying-glass": "binoculars.svg",
    spectacles: "binoculars.svg", compass: "compass.svg", "fishing-rod": "rope.svg", rope: "rope.svg",
    lantern: "compass.svg", "hammer-tool": "hammer-tool.svg", wrench: "hammer-tool.svg",
    pliers: "hammer-tool.svg", saw: "hammer-tool.svg", scissors: "hammer-tool.svg",
    lockpick: "hammer-tool.svg", tongs: "hammer-tool.svg", pickaxe: "hammer-tool.svg",
    shovel: "hammer-tool.svg", chisel: "hammer-tool.svg", "needle-thread": "hammer-tool.svg",
    "balance-scale": "gear.svg", abacus: "gear.svg", gear: "gear.svg", padlock: "gear.svg",
    ruler: "gear.svg", thermometer: "gear.svg", bellows: "gear.svg", "test-tube": "binoculars.svg"
  },
  item: {
    key: "box.svg", scroll: "book-cover.svg", letter: "book-cover.svg", book: "book-cover.svg",
    "book-cover": "book-cover.svg", "white-book": "book-cover.svg", journal: "book-cover.svg",
    "quill-ink": "book-cover.svg", map: "compass.svg", coin: "coin.svg", "coin-stack": "coin.svg",
    wallet: "coin.svg", pouch: "backpack.svg", backpack: "backpack.svg", satchel: "backpack.svg",
    "treasure-chest": "backpack.svg", crate: "backpack.svg", barrel: "backpack.svg", box: "backpack.svg",
    "gem": "gem.svg", ring: "gem.svg", necklace: "gem.svg", amulet: "amulet.svg", crown: "gem.svg",
    "playing-cards": "playing-cards.svg", dice: "playing-cards.svg", flute: "playing-cards.svg",
    lute: "playing-cards.svg", bell: "playing-cards.svg", "pocket-watch": "hourglass.svg",
    "wall-clock": "hourglass.svg", hourglass: "hourglass.svg", "hand-mirror": "amulet.svg"
  }
};

/** Resolve removed v0.1 per-object artwork to a retained category icon without touching custom images. */
export function resolveItemIconPath(path, type = "item") {
  const value = typeof path === "string" ? path : "";
  const prefix = "systems/tears/ui/icons/svg/items/";
  const legacyMagicPrefix = "systems/tears/ui/icons/svg/magic/";
  if (value.startsWith(legacyMagicPrefix)) return "systems/tears/ui/icons/svg/brainstorm.svg";
  if (!value || !value.startsWith(prefix)) return value || DEFAULT_ITEM_ICONS[type] || DEFAULT_ITEM_ICONS.item;
  const file = value.slice(prefix.length).split(/[?#]/)[0];
  const retained = new Set(ITEM_ICON_CATALOG.map(icon => icon.path));
  if (retained.has(value)) return value;
  const slug = file.replace(/\.svg$/i, "");
  const mapped = LEGACY_ICON_CATEGORIES[type]?.[slug];
  if (mapped) return `${prefix}${mapped}`;
  return DEFAULT_ITEM_ICONS[type] || DEFAULT_ITEM_ICONS.item;
}

import { switchCombatView, paintCombatSwitch, combatOverview, damageForWeapon } from "../helpers/combat-view.mjs";
import { hasBayonet, findVictim, reserveAttack, gripId, release } from "../helpers/encounter.mjs";
import { getTearsParryStatus } from "../helpers/parry-tracker.mjs";
import { HowToBeAHeroActor } from '../documents/actor.mjs';
import { HowToBeAHeroDragDropHandler } from '../helpers/drag-drop-handler.mjs';
import { initializeCustomElements } from '../components/_module.mjs';
import { ITEM_ICON_CATALOG, resolveItemIconPath } from '../helpers/item-icons.mjs';
import { TEARS_WEAPON_TALENTS, inferTearsWeaponTalentName, normalizeTearsWeaponTalentName } from '../helpers/config.mjs';
import { openTearsImageGallery, getTearsGalleryCategory } from '../apps/image-gallery.mjs';
import { openTearsRuleTools, openTearsRestDialog, openTearsCalmDialog, openTearsGMCheckDialog, openUnarmedAttack, openUnarmedParry, startTrauerndenAttack, performTrauerndenBite, attemptGrappleEscape, helpAllyEscape } from '../apps/rules-automation.mjs';
import { applyTearsChatMode } from "../helpers/chat-message-visibility.mjs";

const { HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * A specialized subclass for handling external tabs in AppV2
 */
class TabsHtbah {
  constructor(options = {}) {
    this.navSelector = options.navSelector || ".tabs";
    this.contentSelector = options.contentSelector || ".tab-body";
    this.initial = options.initial || "details";
    this.active = this.initial;
    this.callback = options.callback;
  }

  bind(html) {
    if (!html || !(html instanceof HTMLElement)) {
      console.warn("HowToBeAHero | TabsHtbah.bind called with invalid element:", html);
      return;
    }

    this._nav = html.querySelector(this.navSelector);
    this._content = html.querySelector(this.contentSelector);
    
    if (this._nav) {
      this._nav.addEventListener("click", this._onClickNav.bind(this));
    } else {
      console.warn("HowToBeAHero | Navigation element not found:", this.navSelector);
    }
    
    this.activate(this.active);
  }

  _onClickNav(event) {
    const target = event.target.closest("[data-tab]");
    if (!target) return;
    
    event.preventDefault();
    this.activate(target.dataset.tab, { triggerCallback: true });
  }

  activate(tabName, { triggerCallback = false } = {}) {
    if (!this._nav) return false;
    
    // Update navigation
    this._nav.querySelectorAll("[data-tab]").forEach(t => {
      t.classList.toggle("active", t.dataset.tab === tabName);
    });
    
    // Update content
    if (this._content) {
      this._content.querySelectorAll(".tab[data-tab]").forEach(t => {
        t.classList.toggle("active", t.dataset.tab === tabName);
      });
    }
    
    // Update form classes
    const form = this._nav.closest("form");
    if (form) {
      form.className = form.className.replace(/tab-\w+/g, "");
      form.classList.add(`tab-${tabName}`);
    }
    
    this.active = tabName;
    
    if (triggerCallback && this.callback) {
      this.callback(null, this, tabName);
    }
    
    return true;
  }
}

/**
 * Item creation dialog with type and local SVG icon selection.
 */


class NameInputDialog extends foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2) {
  constructor({ defaultName = "", onSubmit, initialType = "", itemPicker = true } = {}) {
    const viewportWidth = Math.max(360, Number(window.innerWidth) || 1280);
    const viewportHeight = Math.max(420, Number(window.innerHeight) || 900);
    const width = Math.min(820, viewportWidth - 32);
    const height = Math.min(760, viewportHeight - 36);
    super({ position: { width, height, left: Math.max(8, Math.round((viewportWidth - width) / 2)), top: Math.max(24, Math.round((viewportHeight - height) / 2)) } });
    this.defaultName = defaultName;
    this.onSubmit = onSubmit;
    this.itemPicker = itemPicker;
    this.initialType = initialType;
    this.selectedType = initialType || (itemPicker ? (ITEM_ICON_CATALOG[0]?.type ?? "item") : "");
    this.selectedIcon = ITEM_ICON_CATALOG.find(icon => icon.type === this.selectedType)?.path ?? "";
    this.selectedWeaponTalent = "";
  }

  static DEFAULT_OPTIONS = {
    id: "create-item-dialog", tag: "dialog",
    window: { title: "Neues Item erstellen", minimizable: false, resizable: true },
    position: { width: 900, height: "auto" },
    classes: ["dialog", "tears", "htbah-item-create-dialog"],
    actions: { cancel: this.prototype._onCancel, submit: this.prototype._onSubmit }
  };

  static PARTS = { form: { template: "systems/tears/templates/dialogs/create-item.hbs" } };

  async _prepareContext() {
    return {
      defaultName: this.defaultName,
      showItemPicker: this.itemPicker,
      iconCatalog: ITEM_ICON_CATALOG,
      categories: [
        { type: "weapon", label: game.i18n.localize("HTBAH.CreateCategoryWeapon") },
        { type: "consumable", label: game.i18n.localize("HTBAH.CreateCategoryConsumable") },
        { type: "armor", label: game.i18n.localize("HTBAH.CreateCategoryArmor") },
        { type: "tool", label: game.i18n.localize("HTBAH.CreateCategoryTool") },
        { type: "item", label: game.i18n.localize("HTBAH.CreateCategoryItem") }
      ],
      selectedType: this.selectedType, selectedIcon: this.selectedIcon,
      weaponTalents: TEARS_WEAPON_TALENTS,
      showWeaponConfiguration: this.selectedType === "weapon"
    };
  }

  _onRender(context, options) {
    if (this.element && !this.element.open) this.element.showModal();

    // ApplicationV2 / native <dialog> may restore a narrower browser default
    // despite the configured Application position. Apply the usable viewport
    // width at render time so labels are not squeezed into narrow icon columns.
    const viewportWidth = Math.max(360, Number(window.innerWidth) || 1280);
    const viewportHeight = Math.max(420, Number(window.innerHeight) || 900);
    const dialogWidth = Math.min(900, viewportWidth - 32);
    const dialogHeight = Math.min(760, viewportHeight - 36);
    this.setPosition?.({
      width: dialogWidth,
      height: dialogHeight,
      left: Math.max(8, Math.round((viewportWidth - dialogWidth) / 2)),
      top: Math.max(18, Math.round((viewportHeight - dialogHeight) / 2))
    });
    if (this.element instanceof HTMLElement) {
      this.element.style.setProperty("width", `${dialogWidth}px`, "important");
      this.element.style.setProperty("min-width", `${Math.min(640, dialogWidth)}px`, "important");
      this.element.style.setProperty("max-width", `calc(100vw - 32px)`, "important");
      this.element.style.setProperty("box-sizing", "border-box", "important");
      const grid = this.element.querySelector(".htbah-icon-grid");
      if (grid) {
        grid.style.setProperty("display", "grid", "important");
        grid.style.setProperty("grid-template-columns", "repeat(5, minmax(0, 1fr))", "important");
        grid.style.setProperty("gap", "10px", "important");
        grid.style.setProperty("width", "100%", "important");
        grid.style.setProperty("min-width", "0", "important");
      }
      this.element.querySelectorAll(".htbah-icon-choice").forEach(button => {
        button.style.setProperty("min-width", "0", "important");
        button.style.setProperty("min-height", "112px", "important");
        button.style.setProperty("height", "auto", "important");
        button.style.setProperty("box-sizing", "border-box", "important");
        button.style.setProperty("white-space", "normal", "important");
        button.style.setProperty("overflow", "visible", "important");
      });
      this.element.querySelectorAll(".htbah-icon-choice span").forEach(label => {
        label.style.setProperty("display", "block", "important");
        label.style.setProperty("width", "100%", "important");
        label.style.setProperty("min-width", "0", "important");
        label.style.setProperty("white-space", "normal", "important");
        label.style.setProperty("word-break", "normal", "important");
        label.style.setProperty("overflow-wrap", "normal", "important");
        label.style.setProperty("hyphens", "auto", "important");
        label.style.setProperty("line-height", "1.25", "important");
        label.style.setProperty("font-size", ".78rem", "important");
        label.style.setProperty("text-align", "center", "important");
      });
    }

    const nameInput = this.element.querySelector('input[name="name"]');
    if (nameInput) { nameInput.focus(); nameInput.select(); }

    const categoryButtons = this.element.querySelectorAll('[data-item-type]');
    const iconButtons = this.element.querySelectorAll('[data-icon-path]');
    const iconSearch = this.element.querySelector('[data-create-icon-search]');
    const weaponTalentSelect = this.element.querySelector('select[name="weaponTalent"]');
    const weaponConfiguration = this.element.querySelector('[data-weapon-configuration]');
    const updateSelection = () => {
      const query = (iconSearch?.value || '').trim().toLocaleLowerCase(game.i18n.lang || undefined);
      categoryButtons.forEach(button => button.classList.toggle("active", button.dataset.itemType === this.selectedType));
      iconButtons.forEach(button => {
        const name = (button.dataset.iconName || button.getAttribute('aria-label') || '').toLocaleLowerCase(game.i18n.lang || undefined);
        const typeMatches = button.dataset.iconType === this.selectedType;
        const searchMatches = !query || name.includes(query);
        button.hidden = !(typeMatches && searchMatches);
        button.classList.toggle("selected", button.dataset.iconPath === this.selectedIcon);
        button.setAttribute("aria-pressed", String(button.dataset.iconPath === this.selectedIcon));
      });
      if (weaponConfiguration) weaponConfiguration.hidden = this.selectedType !== "weapon";
    };
    // If a weapon name is unambiguous (e.g. "Klinge", "Pistole" or "Bogen"),
    // preselect its matching T.E.A.R.S. weapon talent. The player can still
    // override this suggestion manually in the dropdown.
    if (nameInput && !nameInput.dataset.tearsWeaponInferenceBound) {
      nameInput.dataset.tearsWeaponInferenceBound = "true";
      nameInput.addEventListener("input", () => {
        if (this.selectedType !== "weapon" || !weaponTalentSelect || weaponTalentSelect.value) return;
        const inferred = inferTearsWeaponTalentName(nameInput.value);
        if (!inferred || !TEARS_WEAPON_TALENTS.some(entry => entry.name === inferred)) return;
        this.selectedWeaponTalent = inferred;
        weaponTalentSelect.value = inferred;
      });
    }

    categoryButtons.forEach(button => button.addEventListener("click", () => {
      this.selectedType = button.dataset.itemType;
      if (iconSearch) iconSearch.value = "";
      const firstIcon = ITEM_ICON_CATALOG.find(icon => icon.type === this.selectedType);
      this.selectedIcon = firstIcon?.path ?? "";
      updateSelection();
    }));
    iconButtons.forEach(button => button.addEventListener("click", () => {
      this.selectedIcon = button.dataset.iconPath;
      updateSelection();
    }));
    iconSearch?.addEventListener("input", updateSelection);
    weaponTalentSelect?.addEventListener("change", () => { this.selectedWeaponTalent = weaponTalentSelect.value; });
    if (weaponTalentSelect) weaponTalentSelect.value = this.selectedWeaponTalent;
    updateSelection();
  }

  _onCancel() { this.close(); }
  _onSubmit(event) { event.preventDefault(); this._submit(); }

  _submit() {
    const name = this.element.querySelector('input[name="name"]')?.value?.trim();
    if (!name) {
      const key = "HTBAH.WarnNameRequired";
      const localized = game.i18n.localize(key);
      ui.notifications.warn(localized === key ? "Bitte gib einen Namen ein." : localized);
      return;
    }
    if (this.itemPicker && (!this.selectedType || !this.selectedIcon)) { ui.notifications.warn("Bitte wähle eine Kategorie und ein Icon aus."); return; }
    const explicitWeaponType = this.element.querySelector('select[name="weaponTalent"]')?.value || this.selectedWeaponTalent;
    const weaponType = this.selectedType === "weapon"
      ? (normalizeTearsWeaponTalentName(explicitWeaponType) || inferTearsWeaponTalentName(name))
      : "";
    if (this.selectedType === "weapon" && !TEARS_WEAPON_TALENTS.some(entry => entry.name === weaponType)) {
      ui.notifications.warn("Bitte ordne die Waffe einem T.E.A.R.S.-Waffentalent zu. Bei eindeutigen Namen wird die Kategorie automatisch vorgeschlagen.");
      return;
    }
    const weaponProfiles = {
      "Schusswaffen Pistolen": { weaponCategory: "firearm-pistol", attackMode: "ranged" },
      "Schusswaffen Gewehre": { weaponCategory: "firearm-rifle", attackMode: "ranged" },
      "Bögen": { weaponCategory: "bow", attackMode: "ranged" },
      "Wurfwaffen": { weaponCategory: "thrown", attackMode: "ranged" },
      "Nahkampfwaffen stumpf": { weaponCategory: "melee-blunt", attackMode: "melee" },
      "Klingenwaffen": { weaponCategory: "melee-edged", attackMode: "melee" },
      "Nahkampfwaffen spitz": { weaponCategory: "melee-pointed", attackMode: "melee" }
    };
    const weaponProfile = weaponProfiles[weaponType] || { weaponCategory: "other", attackMode: "melee" };
    this.close();
    const iconDefinition = ITEM_ICON_CATALOG.find(icon => icon.type === this.selectedType && icon.path === this.selectedIcon);
    const selection = {
      name,
      type: this.selectedType || this.initialType,
      icon: this.selectedIcon,
      weaponType,
      armorType: iconDefinition?.armorType || "",
      armorLocation: iconDefinition?.armorLocation || "",
      ...weaponProfile
    };
    this.onSubmit?.(this.itemPicker || this.initialType === "weapon" ? selection : name);
  }
}

/**
 * HowToBeAHero Actor Sheet - AppV2 Implementation
 * @extends {foundry.applications.sheets.ActorSheetV2}
 */
export class HowToBeAHeroActorSheet extends HandlebarsApplicationMixin(foundry.applications.sheets.ActorSheetV2) {
  constructor(options = {}) {
    const key = `character${options.document?.limited ? ":limited" : ""}`;
    const prefs = game.user.getFlag("tears", `sheetPrefs.${key}`) ?? {};
    const viewportWidth = Math.max(420, Number(window.innerWidth) || 1280);
    const viewportHeight = Math.max(480, Number(window.innerHeight) || 900);
    const width = Math.max(390, Math.min(Number(prefs.width) || 1120, viewportWidth - 24));
    const savedHeight = Number(prefs.height);
    const height = Math.min(viewportHeight - 32, Math.max(460, savedHeight >= 400 ? savedHeight : 760));
    options.position = {
      ...(options.position ?? {}),
      width,
      height,
      left: Math.max(8, Math.round((viewportWidth - width) / 2)),
      top: Math.max(24, Math.round((viewportHeight - height) / 2))
    };

    super(options);
    this.dragDropHandler = new HowToBeAHeroDragDropHandler(this);
    this._activeTab = "details";
    this._mode = this.constructor.MODES.PLAY;
    this._compactMode = false;
  }

  static DEFAULT_OPTIONS = {
    classes: ["tears", "sheet", "actor", "character"],
    position: {
      width: 1200,
      height: 700
    },
    window: {
      resizable: true
    },
    actions: {
      toggleMode: this.prototype._onChangeSheetMode,
      createDocument: this.prototype._onCreateDocument,
      rollAttribute: this.prototype._onRollAttribute,
      itemAction: this.prototype._onItemAction,
      useMagic: this.prototype._onUseMagic,
      effectAction: this.prototype._onEffectAction,
      removeFavorite: this.prototype._onRemoveFavorite,
      showPortrait: this.prototype._onShowPortrait,
      chooseGalleryImage: this.prototype._onChooseGalleryImage,
      toggleCondition: this.prototype._onToggleCondition,
      adjustQuantity: this.prototype._onAdjustQuantity,
      useFavorite: this.prototype._onUseFavorite,
      removeSkill: this.prototype._onRemoveHeaderItem,
      removeWeapon: this.prototype._onRemoveHeaderItem,
      removeParry: this.prototype._onRemoveHeaderItem,
      rollInitiative: this.prototype._onRollInitiative,
      npcMeleeAttack: this.prototype._onNPCMeleeAttack,
      npcRangedAttack: this.prototype._onNPCRangedAttack,
      openTearsRuleTools: this.prototype._onOpenTearsRuleTools,
      openTearsRest: this.prototype._onOpenTearsRest,
      openTearsCalm: this.prototype._onOpenTearsCalm,
      openTearsGMCheck: this.prototype._onOpenTearsGMCheck,
      unarmedAttack: this.prototype._onUnarmedAttack,
      unarmedParry: this.prototype._onUnarmedParry,
      trauerndenAttack: this.prototype._onTrauerndenAttack,
      trauerndenBite: this.prototype._onTrauerndenBite,
      grappleEscape: this.prototype._onGrappleEscape,
      clearGrapple: this.prototype._onClearGrapple,
      grappleBayonet: this.prototype._onGrappleBayonet,
      amputateHand: this.prototype._onAmputateHand,
      helpAllyEscape: this.prototype._onHelpAllyEscape,
      rollHeaderAbility: this.prototype._onRollHeaderAbility,
      rollHeaderWeapon: this.prototype._onRollHeaderWeapon,
      rollHeaderParry: this.prototype._onRollHeaderParry,
      toggleEditHP: this.prototype._onToggleEditHP,
      toggleEditMana: this.prototype._onToggleEditMana,
      toggleCompactMode: this.prototype._onToggleCompactMode
    }
  };

  // Updated to use the main template
  static PARTS = {
    form: {
      template: "systems/tears/templates/actor/actor-character-sheet.hbs",
      scrollable: [".main-content"]
    }
  };

  static MODES = { PLAY: 1, EDIT: 2 };
  
  static TABS = [
    { tab: "details", label: "TEARS.Tabs.Character", icon: "fas fa-user" },
    { tab: "talents", label: "TEARS.Tabs.Talents", icon: "fas fa-list-check" },
    { tab: "combat", label: "TEARS.Tabs.Combat", icon: "fas fa-crosshairs" },
    { tab: "inventory", label: "TEARS.Tabs.Inventory", icon: "fas fa-box-open" },
    { tab: "effects", label: "TEARS.Tabs.Conditions", icon: "fas fa-heart-pulse" },
    { tab: "biography", label: "TEARS.Tabs.Notes", icon: "fas fa-book-open" }
  ];

  get title() {
    return this.document.name;
  }

  tabGroups = {
    primary: "details"
  };

  /**
   * Prepare context data for rendering
   */
  async _prepareContext(options) {
    // Populate missing T.E.A.R.S. talent items when an older HTBAH character
    // is first opened, so weapon links do not depend on a brand-new actor.
    if (this.document?.type === "character") await this.document.ensureTearsTalentItems?.();
    const context = await super._prepareContext(options);
    
    const isEditable = this.isEditable && (this._mode === this.constructor.MODES.EDIT);
    
    Object.assign(context, {
      editable: isEditable,
      owner: this.document.isOwner,
      isGM: game.user.isGM,
      limited: this.document.limited,
      actor: this.document,
      system: this.document.system,
      flags: this.document.flags,
      config: CONFIG.TEARS,
      armorData: this.document.armorData,
      fields: this.document.schema.fields,
      systemFields: this.document.system.schema.fields,
      cssClass: this._getContextCssClass(this.isEditable),
      rollableClass: this.isEditable ? 'rollable' : '',
      rollData: this.document.getRollData(),
      tabs: this.document.type==="npc" ? this.constructor.TABS.filter(t=>!["talents","combat"].includes(t.tab)) : this.constructor.TABS,
      activeTab: this._activeTab,
      showManaBar: false,
      showEureka: false,
      compactMode: this._compactMode
    });

    // Prepare specialized data
    await Promise.all([
      this._preparePortraitData(context),
      this._prepareHealthData(context),
      this._prepareManaData(context),
      this._prepareHeaderItems().then(items => context.headerItems = items),
      this._prepareItems(context),
      this._prepareEffects(context)
    ]);

    if (this.document.type === "character") {
      context.favorites = await this._prepareFavorites();
      context.favorites.sort((a, b) => a.sort - b.sort);
    }

    context.talentGroups = this.document.talentGroupData || {};
    context.combatData = this.document.combatData || {};
    const checkPenalty = this.document._getTearsCheckPenalty();
    const stanceAttack = Number(this.document.system.attributes.combat?.attackModifier) || 0;
    const stanceParry = Number(this.document.system.attributes.combat?.parryModifier) || 0;
    const characterGrappled = Boolean(this.document.getFlag("tears", "grappledBy"));
    context.combatSettings = this.document.system.attributes.combat;
    context.combatWeapons = this.document.items
      .filter(item => item.type === "weapon" && item.system?.equipped)
      .map(item => {
        const distanceValues = ["5m", "10m", "25m", "50m", "100m"].map(key => Number(item.system?.[`distance${key}`]) || 0);
        const distanceAttack = distanceValues.some(value => value > 0) ? Math.max(...distanceValues) : Number(item.system.attackValue) || 0;
        const firearm = String(item.system?.weaponCategory || "").startsWith("firearm-") || /^Schusswaffen\b/i.test(String(item.system?.weaponType || ""));
        const bayonetMode = characterGrappled && item.system.attackMode==="ranged" && firearm && hasBayonet(this.document,item);
        const bayonetTalentName = String(item.system?.bayonetTalent || "Nahkampfwaffen spitz").toLocaleLowerCase("de");
        const bayonetTalent = this.document.items.find(ability => ability.type === "ability" && ability.name.toLocaleLowerCase("de") === bayonetTalentName);
        const bayonetTalentValue = Math.max(Number(bayonetTalent?.system?.value) || 0, Number(bayonetTalent?.system?.professionBonus) || 0) + (Number(bayonetTalent?.system?.professionVariableBonus) || 0) + (Number(bayonetTalent?.system?.hobbyBonus) || 0);
        const attackAllocation = bayonetMode ? (Number(item.system?.bayonetAttackValue) || bayonetTalentValue) : item.system.attackMode === "ranged" ? distanceAttack : (Number(item.system.attackValue) || 0);
        const attackBase = bayonetMode ? context.combatData.atn : item.system.attackMode === "ranged" ? context.combatData.atd : context.combatData.atn;
        return {
          id: item.id,
          name: item.name,
          img: resolveItemIconPath(item.system?.icon || item.img, item.type),
          system: item.system,
          blocked: characterGrappled && item.system.attackMode==="ranged" && !bayonetMode,
          parryBlocked: characterGrappled && item.system.attackMode==="ranged",
          weaponInitiative: Number(context.combatData.baseInitiative ?? context.combatData.initiative) + (Number(item.system.initiativeModifier)||0),
          displayDamage: damageForWeapon(this.document,item),
          distanceHint: !characterGrappled && item.system.attackMode==="ranged" && distanceValues.some(v=>v>0)
            ? distanceValues.map((v,i)=>`${[5,10,25,50,100][i]} m · ${Math.max(0,attackBase+v+stanceAttack-checkPenalty.total-(checkPenalty.confusionExtra||0))}`).join("   /   ") : "",
          attackTarget: Math.max(0, attackBase + attackAllocation + stanceAttack - checkPenalty.total - (checkPenalty.confusionExtra || 0)),
          parryTarget: Math.max(0, context.combatData.pa + (Number(item.system.parryValue) || 0) + stanceParry - checkPenalty.total - (checkPenalty.confusionExtra || 0)),
          modeLabel: bayonetMode ? "Bajonett · Nahkampf" : game.i18n.localize(item.system.attackMode === "ranged" ? "TEARS.Combat.RangedAttack" : "TEARS.Combat.MeleeAttack")
        };
      });
    context.isGrappled = characterGrappled;
    context.isGM = game.user.isGM;
    const status=getTearsParryStatus(this.document);
    Object.assign(context,combatOverview(this.document,status));
    context.gripName=characterGrappled ? (await fromUuid(this.document.getFlag("tears","grappledBy")).catch(()=>null))?.name || "Unbekannter Gegner" : "";
    context.heldName=this.document.type==="npc"?findVictim(this.document)?.name:"";
    context.hasPenalty=checkPenalty.total>0 || checkPenalty.confusionExtra>0;
    context.penalty=checkPenalty.total+checkPenalty.confusionExtra;

    context.grappledBy = this.document.getFlag("tears", "grappledBy") || "";
    const grappleBayonet = this.document.items.find(item => item.type === "weapon" && hasBayonet(this.document,item) && (String(item.system?.weaponCategory || "").startsWith("firearm-") || /^Schusswaffen\b/i.test(String(item.system?.weaponType || ""))));
    context.grappleBayonetWeaponId = grappleBayonet?.id || null;
    context.tearsInfection = this.document.getFlag("tears", "infected") || null;
    context.handCanAmputate = Boolean(context.tearsInfection?.handCanAmputate && context.tearsInfection?.location === "Hände");
    const leNow = Number(this.document.system.attributes.health.value) || 0;
    const leMax = Number(this.document.system.attributes.health.max) || 0;
    const ggNow = Number(this.document.system.attributes.mentalHealth.value) || 0;
    const ggMax = Number(this.document.system.attributes.mentalHealth.max) || 0;
    context.tearsStates = {
      exhausted: leNow >= 20 && leMax > 0 && leNow < leMax / 2,
      severelyWounded: leNow < 20,
      ongoingFear: ggMax > 0 && ggNow < ggMax / 2,
      muffensausen: ggNow >= 30 && ggNow < 40,
      confused: ggNow >= 20 && ggNow < 30,
      paranoia: ggNow >= 10 && ggNow < 20,
      panic: ggNow < 10,
      madness: ggNow <= 0
    };
    context.mentalHealthPercentage = this.document.system.attributes.mentalHealth.max
      ? (this.document.system.attributes.mentalHealth.value / this.document.system.attributes.mentalHealth.max) * 100
      : 0;

    return context;
  }


  _onRender(context, options) {
    try {
      super._onRender(context, options);

      // Use the dossier layout instead of the legacy header-only compact mode.
      this.element?.classList.remove("compact");
      this.element?.classList.toggle("dossier-compact", this._compactMode);

      // Clamp restored window positions/sizes after Foundry has applied user preferences.
      const viewportWidth = Math.max(420, Number(window.innerWidth) || 1280);
      const viewportHeight = Math.max(480, Number(window.innerHeight) || 900);
      const fittedWidth = Math.max(360, Math.min(Number(this.position?.width) || 1160, viewportWidth - 28));
      const currentHeight = Number(this.position?.height);
      const fittedHeight = Math.max(420, Math.min(currentHeight >= 400 ? currentHeight : 760, viewportHeight - 32));
      // Re-center after Foundry restores old window coordinates from the former
      // HTBAH sheet. Stale saved positions must not push T.E.A.R.S. off-screen.
      if (!this._fittedOnce || fittedWidth!==this.position.width || fittedHeight!==this.position.height) this.setPosition({
        width: fittedWidth,
        height: fittedHeight,
        left: Math.max(8, Math.round((viewportWidth - fittedWidth) / 2)),
        top: Math.max(20, Math.round((viewportHeight - fittedHeight) / 2))
      });

      this._fittedOnce=true;
      // Verify this.element exists and is an HTMLElement
      if (!this.element || !(this.element instanceof HTMLElement)) {
        console.error("HowToBeAHero | this.element is not a valid HTMLElement:", this.element);
        return;
      }
      
      // Initialize custom elements first - moved to this class
      this._initializeCustomElements();
      
      // Setup tab handling using simple click events
      this._setupTabHandling();
      
      // Apply tooltips
      this._initializeTooltips();
      
      // Setup drag and drop if editable
      if (this.isEditable) {
        this._initializeDragDrop();
      }

      // Setup edit mode toggle in header
      this._setupModeToggle();

      // Refresh an open sheet when a round changes on any connected client.
      if (!this._battleHooks) {
        this._battleHooks = ["createCombat","updateCombat","deleteCombat"].map(name => {
          const id=Hooks.on(name, (_combat, changes) => {
            if (name==="updateCombat" && !("round" in (changes??{})) && !("active" in (changes??{}))) return;
            if (this.rendered && this.element?.isConnected) this.render({force:false});
          });
          return [name,id];
        });
      }

      // Setup form input handling for ApplicationV2
      this._setupFormHandling();
      
    } catch (error) {
      console.error("HowToBeAHero | Error in _onRender:", error);
    }
  }

  /**
   * Initialize custom elements - moved from TabsHtbah to this class
   */
  _initializeCustomElements() {
    
    try {
      // Initialize custom elements from the module
      const elementStatus = initializeCustomElements();
      
      // Wait a tick and then initialize htbah-icon elements specifically
      setTimeout(() => {
        // Force upgrade of any htbah-icon elements that might not be initialized
        this.element.querySelectorAll('htbah-icon').forEach(element => {
          if (element.constructor === HTMLElement || element.constructor === HTMLUnknownElement) {
            customElements.upgrade(element);
          }
        });
        
        this._initializeHtbahIcons();
      }, 0);

      // Check for missing icon fonts and provide fallbacks
      this._ensureIconFonts();
      
      // Set up custom element contexts for AppV2
      this._setupCustomElementContexts();
      
    } catch (error) {
      // Provide fallbacks
      this._initializeFallbacks();
    }
  }

  /**
   * Set up contexts for custom elements that expect certain properties
   */
  _setupCustomElementContexts() {
    
    // Set the _sheet property on the main form element so custom elements can find it
    if (this.element) {
      this.element._sheet = this;
    }
    
    // Find and set up item-list-controls elements
    this.element.querySelectorAll('item-list-controls').forEach(element => {
      // Provide the form context that the element expects
      Object.defineProperty(element, 'form', {
        get: () => this.element.querySelector('form'),
        configurable: true
      });
      
      // Provide sheet context
      Object.defineProperty(element, 'sheet', {
        get: () => this,
        configurable: true
      });
    });

    // Find and set up inventory elements
    this.element.querySelectorAll('htbah-inventory').forEach(element => {
      
      // Provide any expected properties
      if (!element._filters) {
        element._filters = {};
      }
      
      // Provide sheet context
      Object.defineProperty(element, 'sheet', {
        get: () => this,
        configurable: true
      });
      
      // Also set _sheet property directly
      element._sheet = this;
    });

    // Find and set up effects elements
    this.element.querySelectorAll('htbah-effects').forEach(element => {
      // Provide sheet context
      Object.defineProperty(element, 'sheet', {
        get: () => this,
        configurable: true
      });
    });
  }

  /**
   * Initialize htbah-icon elements specifically
   */
  _initializeHtbahIcons() {
    const iconElements = this.element.querySelectorAll('htbah-icon');
    
    iconElements.forEach((iconElement, index) => {
      const src = iconElement.getAttribute('src');
      if (!src) return;

      try {
        // Wait for the custom element to initialize, then check if it worked
        setTimeout(() => {
          const hasVisibleContent = iconElement.shadowRoot && 
                                   iconElement.shadowRoot.children.length > 0;
          const hasFallbackContent = iconElement.querySelector('img, svg, i');
          
          if (!hasVisibleContent && !hasFallbackContent) {
            this._createIconFallback(iconElement, src, index);
          }
        }, 100);
        
        // Also create immediate fallback if element looks uninitialized
        if (iconElement.constructor === HTMLElement || iconElement.constructor === HTMLUnknownElement) {
          this._createIconFallback(iconElement, src, index);
        }
        
      } catch (error) {
        this._createIconFallback(iconElement, src, index);
      }
    });
  }
  
  /**
   * Create fallback content for failed htbah-icon elements
   */
  _createIconFallback(iconElement, src, index) {
    // Clear any existing content
    iconElement.innerHTML = '';
    
    // Try IMG fallback first
    const img = document.createElement('img');
    img.src = src;
    img.alt = iconElement.getAttribute('alt') || `Icon ${index}`;
    img.style.cssText = 'width: 100%; height: 100%; object-fit: contain; display: block;';
    
    // Handle image load failure
    img.onerror = () => {
      iconElement.innerHTML = '<i class="fas fa-cube" style="font-size: 1em; color: currentColor;"></i>';
    };
    
    iconElement.appendChild(img);
    
    // Set container styles
    iconElement.style.cssText = 'display: inline-block; width: 1em; height: 1em; vertical-align: middle;';
    iconElement.classList.add('fallback-icon');
  }

  /**
   * Ensure icon fonts are loaded and provide fallbacks
   */
  _ensureIconFonts() {
    // Check if FontAwesome is loaded
    const testElement = document.createElement('i');
    testElement.className = 'fas fa-test';
    testElement.style.position = 'absolute';
    testElement.style.left = '-9999px';
    document.body.appendChild(testElement);
    
    // Check computed styles to see if font loaded
    const computed = window.getComputedStyle(testElement);
    const fontFamily = computed.fontFamily;
    
    document.body.removeChild(testElement);
    
    if (!fontFamily || !fontFamily.includes('Font Awesome')) {
      console.warn("HowToBeAHero | FontAwesome not detected, icons may not display properly");
      
      // Add fallback styles for critical icons
      this._addIconFallbacks();
    }
  }

  /**
   * Add fallback styles for icons when font icons fail
   */
  _addIconFallbacks() {
    const style = document.createElement('style');
    style.textContent = `
      .tears .fas.fa-cog::before,
      .tears .fas.fa-bolt::before,
      .tears .fas.fa-feather::before,
      .tears .fas.fa-dice-d20::before {
        content: "⚙" !important;
        font-family: system-ui, -apple-system, sans-serif !important;
      }
      .tears .fas.fa-bolt::before {
        content: "⚡" !important;
      }
      .tears .fas.fa-feather::before {
        content: "✒" !important;
      }
      .tears .fas.fa-dice-d20::before {
        content: "🎲" !important;
      }
      .tears htbah-icon:not(:empty) {
        display: inline-block;
        width: 1em;
        height: 1em;
      }
      .tears htbah-icon img {
        width: 100%;
        height: 100%;
        object-fit: contain;
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * Initialize basic fallbacks when custom elements fail entirely
   */
  _initializeFallbacks() {
    
    // Replace failed htbah-icon elements with img tags
    this.element.querySelectorAll('htbah-icon').forEach(element => {
      const src = element.getAttribute('src');
      if (src && !element.querySelector('img')) {
        const img = document.createElement('img');
        img.src = src;
        img.style.width = '1em';
        img.style.height = '1em';
        element.appendChild(img);
      }
    });
    
    // Replace failed slide-toggle elements with checkboxes
    this.element.querySelectorAll('slide-toggle').forEach(element => {
      if (element.constructor === HTMLUnknownElement) {
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = element.hasAttribute('checked');
        checkbox.className = element.className;
        element.parentNode.replaceChild(checkbox, element);
      }
    });
  }

  /**
   * Setup tab handling using simple click events
   */
  async close(options={}) {
    const result=await super.close(options);
    if (!this.rendered) {
      for (const [name,id] of this._battleHooks??[]) Hooks.off(name,id);
      this._battleHooks=null;
      if (this._regularView) {
        this._activeTab=this._regularView.tab;
        this._compactMode=false;
        this._regularView=null;
        this._fittedOnce=false;
      }
    }
    return result;
  }

  _setupTabHandling() {
    // Bind only to the visible top navigation. Content panels also carry
    // data-tab attributes and must not act as navigation triggers.
    const navigation = this.element?.querySelector('.tears-tabs[data-group="primary"]');
    if (navigation && navigation.dataset.tearsTabsBound !== "true") {
      navigation.dataset.tearsTabsBound = "true";
      navigation.addEventListener("click", event => {
        const trigger = event.target instanceof Element ? event.target.closest('[data-tab]') : null;
        if (!trigger || !navigation.contains(trigger)) return;
        event.preventDefault();
        const requested = trigger.dataset.tab;
        if (requested) this._activateTab(requested);
      });
    }

    const available = new Set(Array.from(navigation?.querySelectorAll('[data-tab]') ?? []).map(entry => entry.dataset.tab));
    const requested = this._compactMode ? (this.document.type==="npc"?"details":"combat") : available.has(this._activeTab) ? this._activeTab : "details";
    this._activateTab(requested);
  }

  /**
   * Activate one primary page without allowing nested inventory/effect controls
   * to be mistaken for tab navigation.
   */
  _activateTab(tabName) {
    const navigation = this.element?.querySelector('.tears-tabs[data-group="primary"]');
    const available = new Set(Array.from(navigation?.querySelectorAll('[data-tab]') ?? []).map(entry => entry.dataset.tab));
    if (!available.has(tabName)) tabName = "details";
    this._activeTab = tabName;

    navigation?.querySelectorAll('[data-tab]').forEach(entry => {
      const active = entry.dataset.tab === tabName;
      entry.classList.toggle('active', active);
      if (active) entry.setAttribute('aria-current', 'page');
      else entry.removeAttribute('aria-current');
    });

    const tabBody = this.element?.querySelector('.tears-tab-body');
    tabBody?.querySelectorAll(':scope > .tab[data-tab]').forEach(panel => {
      const active = panel.dataset.tab === tabName;
      panel.classList.toggle('active', active);
      panel.hidden = !active;
    });

    if (this.element) {
      this.element.className = this.element.className.replace(/tab-[\w-]+/g, '').trim();
      this.element.classList.add(`tab-${tabName}`);
    }

    if (tabBody) tabBody.scrollTop = 0;
    const createChild = this.element?.querySelector('.create-child');
    if (createChild) {
      createChild.dataset.type = 'item';
      createChild.hidden = tabName !== 'inventory';
      const typeLabel = game.i18n.localize('DOCUMENT.Item');
      createChild.setAttribute('aria-label', game.i18n.format('SIDEBAR.Create', { type: typeLabel }));
    }
  }

  /**
   * Setup the edit mode toggle in the header
   */
  _setupModeToggle() {
    // Only show mode toggles to users with edit permission
    if (!this.isEditable) return;

    const header = this.element.querySelector(".window-header");
    if (!header) return;
    if (header.querySelector(".mode-slider")) {
      header.querySelector(".mode-slider").checked = this._mode === this.constructor.MODES.EDIT;
      const compactButton = header.querySelector(".fd-combat-switch");
      if (compactButton) paintCombatSwitch(compactButton,this._compactMode);
      return;
    }

    // Create edit mode toggle
    const editToggle = document.createElement("slide-toggle");
    editToggle.checked = this._mode === this.constructor.MODES.EDIT;
    editToggle.classList.add("mode-slider");
    editToggle.dataset.tooltip = "HTBAH.SheetModeEdit";
    editToggle.setAttribute("aria-label", game.i18n.localize("HTBAH.SheetModeEdit"));
    editToggle.addEventListener("change", (event) => this._onChangeSheetMode(event, editToggle));
    editToggle.addEventListener("dblclick", event => event.stopPropagation());
    editToggle.addEventListener("pointerdown", event => event.stopPropagation());

    const compactToggle = document.createElement("button");
    compactToggle.type = "button";
    compactToggle.className = "fd-combat-switch";
    paintCombatSwitch(compactToggle,this._compactMode);
    compactToggle.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      this._onToggleCompactMode(event,compactToggle);
    });
    for (const type of ["dblclick","pointerdown"]) compactToggle.addEventListener(type, event => event.stopPropagation());

    // Add both toggles to header in correct order (edit/play first, then compact/combat)
    header.insertAdjacentElement("afterbegin", compactToggle);
    header.insertAdjacentElement("afterbegin", editToggle);

    // Update header buttons
    header.querySelectorAll(".header-button").forEach(btn => {
      const label = btn.querySelector(":scope > i")?.nextSibling;
      if (label && label.nodeType === Node.TEXT_NODE) {
        btn.dataset.tooltip = label.textContent;
        btn.setAttribute("aria-label", label.textContent);
        label.remove();
      }
    });
  }

  // ... rest of the methods remain the same ...
  
  /**
   * Enhanced context CSS class generation
   */
  _getContextCssClass(editable) {
    const baseClass = editable ? 'editable' : this.isEditable ? 'interactable' : 'locked';
    const activeTab = this._activeTab;
    const sidebarClass = this._getSidebarClass(activeTab);
    const actorType = this.document.type;
    return `${baseClass} ${actorType} ${sidebarClass}`;
  }

  /**
   * Get sidebar CSS class based on user preferences
   */
  _getSidebarClass(activeTab) {
    const sidebarCollapsed = game.user.getFlag('tears', 
      `sheetPrefs.character.tabs.${activeTab}.collapseSidebar`);
    return sidebarCollapsed ? ' collapsed' : '';
  }

  /**
   * Prepare portrait data
   */
  _preparePortraitData(context) {
    const showTokenPortrait = this.document.getFlag('tears', 'showTokenPortrait') === true;
    const token = this.document.isToken ? this.document.token : this.document.prototypeToken;
    
    context.portrait = {
      token: showTokenPortrait,
      src: showTokenPortrait ? token.texture.src : this.document.img,
      path: showTokenPortrait ? (this.document.isToken ? '' : 'prototypeToken.texture.src') : 'img'
    };
  }

  /**
   * Prepare health data
   */
  _prepareHealthData(context) {
    const health = this.document.system.attributes.health;
    const mentalHealth = this.document.system.attributes.mentalHealth;
    context.healthPercentage = health.max ? (health.value / health.max) * 100 : 0;
    context.mentalHealthPercentage = mentalHealth.max ? (mentalHealth.value / mentalHealth.max) * 100 : 0;
  }

  /**
   * Prepare mana data
   */
  _prepareManaData(context) {
    const mana = this.document.system.attributes.mana;
    context.manaPercentage = mana.max ? (mana.value / mana.max) * 100 : 0;
  }

  /**
   * Prepare header items
   */
  async _prepareHeaderItems() {
    const headerItems = { ability: null, weapon: null, parry: null };

    const abilityId = this.document.getFlag("tears", "headerAbility");
    const weaponId = this.document.getFlag("tears", "headerWeapon");
    const parryId = this.document.getFlag("tears", "headerParry");

    if (abilityId) {
      const item = this.document.items.get(abilityId);
      if (item) {
        headerItems.ability = {
          id: item.id,
          name: item.name,
          img: resolveItemIconPath(item.system?.icon || item.img, item.type),
          type: item.type
        };
      }
    }

    if (weaponId) {
      const item = this.document.items.get(weaponId);
      if (item) {
        headerItems.weapon = {
          id: item.id,
          name: item.name,
          img: resolveItemIconPath(item.system?.icon || item.img, item.type),
          type: item.type
        };
      }
    }

    if (parryId) {
      const item = this.document.items.get(parryId);
      if (item) {
        headerItems.parry = {
          id: item.id,
          name: item.name,
          img: resolveItemIconPath(item.system?.icon || item.img, item.type),
          type: item.type
        };
      }
    }

    return headerItems;
  }

  /**
   * Prepare effects data
   */
  async _prepareEffects(context) {
    // Conditions
    if (game.tears?.managers?.conditions) {
      context.conditions = game.tears.managers.conditions.getAllConditions().map(c => ({
        id: c.id,
        name: c.name,
        icon: c.icon,
        disabled: !game.tears.managers.conditions.isConditionActive(this.document, c)
      }));
    } else {
      console.warn('HowToBeAHero | ConditionManager not available. Skipping condition preparation.');
      context.conditions = [];
    }

    // Effects
    if (game.tears?.managers?.effects) {
      context.effects = game.tears.managers.effects.prepareActiveEffectCategories(this.document.effects);
    } else {
      console.warn('HowToBeAHero | EffectsManager not available. Skipping effects preparation.');
      context.effects = {};
    }
  }

  /**
   * Organize and classify Items for Character sheets
   */
  _prepareItems(context) {
    const allItems = this.document.items;
    
    // Containers for different item types
    const items = [];
    const consumables = [];
    const weapons = [];
    const armors = [];
    const tools = [];
    const abilities = [];
    const magicAbilities = [];

    for (const item of allItems) {
      item.img ||= Item.DEFAULT_ICON;
      // UI-only image fallback keeps old v0.1 item paths working after icon consolidation.
      item.displayIcon = resolveItemIconPath(item.system?.icon || item.img, item.type);

      // Prepare item context for template usage
      item.ctx = this._prepareItemContext(item);

      switch (item.type) {
        case "item":
          items.push(item);
          break;
        case "consumable":
          consumables.push(item);
          break;
        case "weapon":
          weapons.push(item);
          break;
        case "armor":
          armors.push(item);
          break;
        case "tool":
          tools.push(item);
          break;
        case "ability":
          abilities.push(item);
          break;
        case "magic":
          magicAbilities.push(item);
          break;
      }
    }

    // Attach to context
    context.items = items;
    context.consumables = consumables;
    context.weapons = weapons;
    context.armors = armors;
    context.tools = tools;
    context.abilities = abilities;
    context.magicAbilities = magicAbilities.sort((a, b) => (a.sort || 0) - (b.sort || 0));

    // Create sections array for use in the template
    context.sections = [
      { label: "HTBAH.ItemPl", dataset: { type: "item" }, items: items },
      { label: "HTBAH.consumablePl", dataset: { type: "consumable" }, items: consumables },
      { label: "HTBAH.weaponPl", dataset: { type: "weapon" }, items: weapons },
      { label: "HTBAH.armorPl", dataset: { type: "armor" }, items: armors },
      { label: "HTBAH.toolPl", dataset: { type: "tool" }, items: tools },
    ];

    // Sort items within each section
    for (let section of context.sections) {
      section.items?.sort((a, b) => (a.sort || 0) - (b.sort || 0));
    }
  }

  /**
   * Prepare item context for template usage
   * @param {Item} item - The item to prepare context for
   * @returns {Object} Context object for the item
   */
  _prepareItemContext(item) {
    const ctx = {};

    // Prepare equip context
    if (["weapon", "armor"].includes(item.type)) {
      const isEquipped = item.system.equipped || false;
      ctx.equip = {
        applicable: true,
        cls: isEquipped ? "active" : "",
        title: isEquipped ? "HTBAH.Unequip" : "HTBAH.Equip",
        disabled: false
      };
    }

    // Prepare rollable context - abilities are always rollable, others need rollable property set to true
    const rollableClasses = [];
    if (this.isEditable && (item.type === "weapon" || item.type === "ability" || item.system.rollable === true)) {
      rollableClasses.push("rollable");
    }
    ctx.rollableClass = rollableClasses.join(" ");

    // Prepare subtitle for display
    ctx.subtitle = this._getItemSubtitle(item);

    return ctx;
  }

  /**
   * Prepare favorites for display
   */
  async _prepareFavorites() {
    const favoritePromises = this.document.system.favorites.map(async f => {
      const { id, type, sort } = f;
      const favorite = await fromUuid(id);
      if (!favorite && ((type === "item") || (type === "effect"))) return null;

      let data;
      if (type === "item") data = await favorite.system.getFavoriteData();
      else if (type === "effect") data = await favorite.getFavoriteData();
      else data = await this._getFavoriteData(type, id);
      if (!data) return null;

      const { img, title, subtitle, value, uses, quantity, modifier, passive, save, range, reference, toggle, suppressed, level } = data;

      const css = [];
      if (uses) css.push("uses");
      else if (modifier !== undefined) css.push("modifier");
      else if (save?.dc) css.push("save");
      else if (value !== undefined) css.push("value");

      if (toggle === false) css.push("disabled");
      if (uses?.max > 100) css.push("uses-sm");
      
      if (modifier !== undefined) {
        const value = Number(modifier.replace?.(/\s+/g, "") ?? modifier);
        if (!isNaN(value)) modifier = { abs: Math.abs(value), sign: value < 0 ? "-" : "+" };
      }

      const rollableClass = [];
      // Abilities are always rollable when editable, items only if they have rollable property set to true
      if (this.isEditable && (type === "ability" || (type === "item" && favorite.system?.rollable === true) || (type === "tool"))) {
        rollableClass.push("rollable");
      }
      if (type === "ability") rollableClass.push("ability-name");
      else if (type === "tool") rollableClass.push("tool-name");

      if (suppressed) subtitle = game.i18n.localize("HTBAH.Suppressed");
      
      const finalRollableClass = rollableClass.filterJoin(" ");
      
      const displayImg = favorite?.documentName === "Item"
        ? resolveItemIconPath(img, favorite.type)
        : img;

      return {
        id, img: displayImg, type, title, value, uses, sort, save, modifier, passive, range, reference, suppressed, level,
        itemId: type === "item" ? favorite.id : null,
        effectId: type === "effect" ? favorite.id : null,
        parentId: (type === "effect") && (favorite.parent !== favorite.target) ? favorite.parent.id : null,
        preparationMode: type === "slots" ? id === "pact" ? "pact" : "prepared" : null,
        key: (type === "ability") || (type === "tool") ? id : null,
        toggle: toggle === undefined ? null : { applicable: true, value: toggle },
        quantity: quantity > 1 ? quantity : "",
        rollableClass: finalRollableClass,
        css: css.filterJoin(" "),
        bareName: type === "slots",
        subtitle: Array.isArray(subtitle) ? subtitle.filterJoin(" &bull; ") : subtitle
      };
    });

    const resolvedFavorites = (await Promise.all(favoritePromises)).filter(f => f !== null);
    return resolvedFavorites;
  }

  /**
   * Get favorite data for a specific type and ID
   */
  async _getFavoriteData(type, id) {
    switch(type) {
      case 'effect':
        const effect = await fromUuid(id);
        if (!effect) return null;
        return {
          img: effect.img ?? effect.icon,
          title: effect.name ?? effect.label,
          subtitle: effect.description,
          toggle: !effect.disabled
        };
        
      default:
        const item = await fromUuid(id);
        if (!item) return null;
        return {
          img: item.img,
          title: item.name,
          subtitle: this._getItemSubtitle(item),
          value: item.system.value,
          uses: item.system.uses,
          quantity: item.system.quantity,
          toggle: item.system.equipped !== undefined ? item.system.equipped : undefined
        };
    }
  }

  /**
   * Get subtitle for an item
   */
  _getItemSubtitle(item) {
    switch(item.type) {
      case 'weapon': {
        const categories = {
          "firearm-pistol": "Schusswaffe · Pistole/Revolver",
          "firearm-rifle": "Schusswaffe · Gewehr/Büchse",
          "firearm-shotgun": "Schusswaffe · Flinte",
          "bow": "Bogen",
          "crossbow": "Armbrust",
          "thrown": "Wurfwaffe",
          "melee-blunt": "Nahkampf · stumpf",
          "melee-edged": "Nahkampf · Klinge",
          "melee-pointed": "Nahkampf · spitz"
        };
        const category = categories[item.system?.weaponCategory] || (item.system?.attackMode === "ranged" ? "Distanzwaffe" : "Nahkampfwaffe");
        const bayonet = item.system?.bayonetMounted ? " · Bajonett" : "";
        return `${category}${bayonet} · ${item.system.formula}`;
      }
      case 'armor': {
        const slotLabels = { hands: "Hände", arms: "Arme", feet: "Füße", legs: "Beine", head: "Kopf", torso: "Torso", hips: "Hüfte" };
        const typeLabels = { gloves: "Handschuhe", boots: "Stiefel", armguards: "Armschutz", hipguards: "Hüftschutz", legguards: "Beinschutz", helmet: "Helm", vest: "Weste", clothing: "Allgemeine Kleidung", cloak: "Umhang", light: "Leichte Rüstung", medium: "Mittlere Rüstung", heavy: "Schwere Rüstung", shield: "Schild" };
        return `${typeLabels[item.system?.armorType] || "Rüstung"} · ${slotLabels[item.system?.armorLocation] || "Körperbereich nicht festgelegt"} · RS ${item.system.armor}`;
      }
      case 'tool':
      case 'consumable':
      case 'item':
        return item.system.type || null;
      default:
        return null;
    }
  }

  /**
   * Initialize tooltips
   */
  _initializeTooltips() {
    this.element.querySelectorAll(".item-tooltip").forEach(this._applyItemTooltips.bind(this));
    this.element.querySelectorAll("[data-reference-tooltip]").forEach(this._applyReferenceTooltips.bind(this));
  }

  /**
   * Setup form input handling for ApplicationV2
   */
  _setupFormHandling() {
    
    // Handle all input changes for automatic saving
    this.element.querySelectorAll('input[type="text"], input[type="number"], textarea, select').forEach(input => {
      // Skip inputs that shouldn't auto-save (like search fields)
      if (input.name && (input.name.startsWith('system.') || input.name === 'name')) {
        input.addEventListener('change', this._onFormInput.bind(this));

      }
    });
  }

  /**
   * Handle form input changes
   */
  async _onFormInput(event) {
    const target = event.target;
    const name = target.name;
    const value = target.value;
    
    // Check if this is an item input (has data-item-id)
    const itemId = target.dataset.itemId;
    if (itemId) {
      // This is an item input, update the embedded item
      const item = this.document.items.get(itemId);
      if (!item) {
        console.warn(`HowToBeAHero | Item ${itemId} not found`);
        return;
      }
      
      // Handle different data types for item updates
      let processedValue = value;
      if (target.dataset.dtype === "Number" || target.type === "number") {
        processedValue = Number(String(value).trim().replace(/^[−–]/,"-")) || 0;
      } else if (target.dataset.dtype === "Boolean" || target.type === "checkbox") {
        processedValue = target.checked;
      }
      
      const updateData = { [name]: processedValue };
      
      try {
        await item.update(updateData);
      } catch (error) {
        console.error("HowToBeAHero | Error updating item:", error);
        ui.notifications.error("Failed to save item changes.");
      }
      return;
    }
    
    // Actor input handling
    if (!name || !(name.startsWith('system.') || name === 'name')) return;
    
    // Create update data
    const updateData = {};
    
    // Handle different data types
    let processedValue = value;
    if (target.dataset.dtype === "Number" || target.type === "number") {
      processedValue = Number(value) || 0;
    } else if (target.dataset.dtype === "Boolean" || target.type === "checkbox") {
      processedValue = target.checked;
    }
    
    updateData[name] = processedValue;
    
    try {
      await this.document.update(updateData);
    } catch (error) {
      console.error("HowToBeAHero | Error updating actor:", error);
      ui.notifications.error("Failed to save changes.");
    }
  }

  /**
   * Initialize drag and drop
   */
  _initializeDragDrop() {
    this.element.querySelectorAll('li.item').forEach(li => {
      if (!li.classList.contains('inventory-header')) {
        li.setAttribute('draggable', true);
        li.addEventListener('dragstart', this.dragDropHandler.onDragStart.bind(this.dragDropHandler), false);
        li.addEventListener('dragend', this.dragDropHandler.onDragEnd.bind(this.dragDropHandler), false);
      }
    });

    this.element.querySelectorAll('.favorites, .header-stat-column[data-slot], .skillSet-category, .items-section').forEach(zone => {
      zone.addEventListener('dragover', this.dragDropHandler.onDragOver.bind(this.dragDropHandler));
      zone.addEventListener('dragleave', this.dragDropHandler.onDragLeave.bind(this.dragDropHandler));
      zone.addEventListener('drop', this.dragDropHandler.onDrop.bind(this.dragDropHandler));
    });

    // Add the entire sheet as a drop zone for item exchanges with other characters
    this.element.addEventListener('dragover', this.dragDropHandler.onDragOver.bind(this.dragDropHandler));
    this.element.addEventListener('dragleave', this.dragDropHandler.onDragLeave.bind(this.dragDropHandler));
    this.element.addEventListener('drop', this.dragDropHandler.onDrop.bind(this.dragDropHandler));
  }

  /**
   * Handle tab changes
   */
  _onChangeTab(event, tabs, active) {
    if (active) {
      this._activateTab(active);
    }
  }

  /**
   * Handle sheet mode changes
   */
  async _onChangeSheetMode(event, target) {
    const { MODES } = this.constructor;
    const toggle = target;
    const label = game.i18n.localize(`HTBAH.SheetMode${toggle.checked ? "Edit" : "Play"}`);
    toggle.dataset.tooltip = label;
    toggle.setAttribute("aria-label", label);
    this._mode = toggle.checked ? MODES.EDIT : MODES.PLAY;
    
    await this.submit();
    this.render();
  }

  /**
   * Handle compact mode toggle
   */
  _onToggleCompactMode() {
    switchCombatView(this,!this._compactMode);
  }

  /**
   * Handle initiative rolls
   */
  async _rollNPCAttack(mode, options = {}) {
    if (this.document.type !== "npc") return;
    if (!game.user.isGM && !this.document.isOwner) return;
    const combat = this.document.system.attributes.combat ?? {};
    const target = Math.max(0, Number(mode === "ranged" ? combat.attackRanged : combat.attackMelee) || 0);
    const damage = mode === "ranged" ? this.document.system.npc?.rangedDamage : this.document.system.npc?.meleeDamage;
    if (mode==="ranged" && target<=0) return ui.notifications.warn("Dieser Gegner hat keinen Fernkampfangriff.");
    if (findVictim(this.document)) return ui.notifications.warn("Der Gegner hält einen Charakter fest. Nutze den Biss.");
    if ((this.document.getFlag("tears","generatedMonster") || this.document.getFlag("tears","monsterTemplate")) && !await reserveAttack(this.document)) return;
    const selectedToken = Array.from(game.user.targets ?? [])[0];
    const defender = selectedToken?.actor ?? null;
    const roll = await (new Roll("1d20")).evaluate();
    const total = Number(roll.total);
    const criticalSuccess = total === 1;
    const criticalFailure = total === 20;
    const success = criticalSuccess || (!criticalFailure && total <= target);
    const attackName = mode === "ranged" ? "Fernkampf" : "Nahkampf";
    const outcome = !success ? (criticalFailure ? "KRITISCHER MISSERFOLG" : "PROBE MISSGLÜCKT – FEHLSCHLAG")
      : criticalSuccess ? "KRITISCHER TREFFER" : "PROBE GELUNGEN – TREFFER";
    const criticalLine = criticalSuccess ? "<p class=\"tears-critical-callout\"><strong>KRITISCHER TREFFER</strong> · Nicht pariert: ausgewürfelten Schaden verdoppeln.</p>"
      : criticalFailure ? "<p class=\"tears-critical-callout is-failure\"><strong>KRITISCHER MISSERFOLG</strong></p>" : "";
    const combatAction = success && defender ? {
      kind: "npcAttack", sourceActorUuid: this.document.uuid, targetActorUuid: defender.uuid,
      damageFormula: damage || "1d6", attackMode: mode, criticalSuccess, success: true,
      attackResolved: true, parryResolved: false, damageRolled: false
    } : null;
    let damageRoll = null;
    // Without a selected target there is no chat-context parade to resolve;
    // retain the previous immediate damage behaviour for unopposed test rolls.
    if (success && !defender && damage) {
      const formula = String(damage).replace(/[wW]/g, "d").replace(/\s+/g, "");
      try { damageRoll = await (new Roll(criticalSuccess ? `(${formula})*2` : formula)).evaluate(); }
      catch (error) { console.warn("T.E.A.R.S. | Ungültige NPC-Schadensformel", formula, error); }
    }
    const messageData = {
      speaker: ChatMessage.getSpeaker({actor:this.document}),
      rolls: [roll, ...(damageRoll ? [damageRoll] : [])],
      flavor: `${this.document.name} · ${attackName}`,
      content: `<strong>W20 ${total} gegen AT ${target}</strong><br><strong>${outcome}</strong>${defender ? `<br>Ziel: ${Handlebars.escapeExpression(defender.name)}. Rechtsklick auf diese Nachricht für Parade und Schaden.` : ""}${criticalLine}${damageRoll ? `<br>Schaden: <strong>${damageRoll.total}</strong>${criticalSuccess ? " (kritisch verdoppelt)" : ""}` : ""}`,
      ...(combatAction ? { flags: { tears: { combatAction } } } : {})
    };
    await ChatMessage.create(applyTearsChatMode(messageData));
    return { roll, success, target, damage, damageRoll, defender, criticalSuccess, criticalFailure };
  }

  _onNPCMeleeAttack() { return this._rollNPCAttack("melee"); }
  _onNPCRangedAttack() { return this._rollNPCAttack("ranged"); }

  _onOpenTearsRuleTools() { return openTearsRuleTools(this.document); }
  _onOpenTearsRest() { return openTearsRestDialog(this.document); }
  _onOpenTearsCalm() { return openTearsCalmDialog(this.document); }
  _onOpenTearsGMCheck() { return openTearsGMCheckDialog(this.document); }
  _onUnarmedAttack() { return openUnarmedAttack(this.document); }
  _onUnarmedParry() { return openUnarmedParry(this.document); }
  _onTrauerndenAttack() { return startTrauerndenAttack(this.document); }
  _onTrauerndenBite() { return performTrauerndenBite(this.document); }
  async _onClearGrapple() {
    if (!game.user.isGM) return;
    const victim=this.document.type==="npc" ? findVictim(this.document) : this.document;
    if (victim) await release(victim,victim.getFlag("tears","grappledBy"),gripId(victim));
    this.render();
  }
  _onGrappleEscape() { return attemptGrappleEscape(this.document); }
  _onGrappleBayonet() {
    const weapon = this.document.items.find(item => item.type === "weapon" && hasBayonet(this.document,item) && (String(item.system?.weaponCategory || "").startsWith("firearm-") || /^Schusswaffen\b/i.test(String(item.system?.weaponType || ""))));
    if (!weapon) { ui.notifications.warn("Keine ausgerüstete Schusswaffe mit aufgesetztem Bajonett gefunden."); return; }
    return this.document.rollWeaponCheck(weapon, "attack");
  }
  async _onAmputateHand() {
    if (!game.user.isGM && !this.document.isOwner) return;
    const infection = this.document.getFlag("tears", "infected");
    if (!infection || infection.location !== "Hände") return;
    await this.document.setFlag("tears", "amputatedHand", true);
    await this.document.unsetFlag("tears", "infected");
    await ChatMessage.create(applyTearsChatMode({ speaker: ChatMessage.getSpeaker({actor:this.document}), flavor: "Amputation", content: `<strong>${this.document.name}</strong>: Die infizierte Hand wurde amputiert. Die Ausbreitung wird aufgehalten; medizinische Versorgung ist erforderlich.` }));
    this.render();
  }
  _onHelpAllyEscape() { return helpAllyEscape(this.document); }

  async _onRollInitiative(event, target) {
    if (!this.document.isOwner && !game.user.isGM) return;
    return this.document.rollInitiative({createCombatants: true});
  }

  /**
   * Handle header ability rolls
   */
  async _onRollHeaderAbility(event, target) {
    if (!this.document.isOwner && !game.user.isGM) return;

    const abilityId = this.document.getFlag("tears", "headerAbility");
    if (!abilityId) return;

    const item = this.document.items.get(abilityId);
    if (!item) return;

    return item.roll();
  }

  /**
   * Handle header weapon rolls
   */
  async _onRollHeaderWeapon(event, target) {
    if (!this.document.isOwner && !game.user.isGM) return;

    const weaponId = this.document.getFlag("tears", "headerWeapon");
    if (!weaponId) return;

    const item = this.document.items.get(weaponId);
    if (!item) return;

    return item.roll();
  }

  /**
   * Handle header parry rolls
   */
  async _onRollHeaderParry(event, target) {
    if (!this.document.isOwner && !game.user.isGM) return;

    const parryId = this.document.getFlag("tears", "headerParry");
    if (!parryId) return;

    const item = this.document.items.get(parryId);
    if (!item) return;

    return item.roll();
  }

  /**
   * Handle HP editing toggle
   */
  async _onToggleEditHP(event, target) {
    const isEditMode = this._mode === this.constructor.MODES.EDIT;
    if (isEditMode) return;
    
    const hasPermission = this.document.isOwner || game.user.isGM;
    if (!hasPermission) return;

    const container = target.closest(".hit-points");
    const input = container.querySelector("input[name='system.attributes.health.value']");
    const value = container.querySelector(".value");

    const shouldEdit = target.dataset.edit === "true";
    
    if (shouldEdit) {
      value.style.display = "none";
      input.style.display = "inline";
      input.focus();
      input.select();
      target.dataset.edit = "false";
    } else {
      value.style.display = "inline";
      input.style.display = "none";
      target.dataset.edit = "true";

      if (input.value !== value.textContent) {
        await this.document.update({
          "system.attributes.health.value": Math.min(
            this.document.system.attributes.health.max,
            Math.max(0, parseInt(input.value, 10) || 0)
          )
        });
      }
    }
  }

  /**
   * Handle Mana editing toggle
   */
  async _onToggleEditMana(event, target) {
    const isEditMode = this._mode === this.constructor.MODES.EDIT;
    if (isEditMode) return;
    
    const hasPermission = this.document.isOwner || game.user.isGM;
    if (!hasPermission) return;

    const container = target.closest(".mana-points");
    const input = container.querySelector("input[name='system.attributes.mana.value']");
    const value = container.querySelector(".value");

    const shouldEdit = target.dataset.edit === "true";
    
    if (shouldEdit) {
      value.style.display = "none";
      input.style.display = "inline";
      input.focus();
      input.select();
      target.dataset.edit = "false";
    } else {
      value.style.display = "inline";
      input.style.display = "none";
      target.dataset.edit = "true";

      if (input.value !== value.textContent) {
        await this.document.update({
          "system.attributes.mana.value": Math.min(
            this.document.system.attributes.mana.max,
            Math.max(0, parseInt(input.value, 10) || 0)
          )
        });
      }
    }
  }

  /** Roll one of the six HowToBeAHero core attributes. */
  async _onRollAttribute(event, target) {
    if (!this.document.isOwner && !game.user.isGM) return;
    const attribute = target.dataset.attribute;
    return this.document.rollAttribute(attribute);
  }

  /**
   * Handle item actions (edit, delete, roll, etc.)
   */
  _onItemAction(event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const action = target.dataset.subAction || target.dataset.action;
    const item = this.document.items.get(itemId);

    if (!item && action !== "roll") return;

    switch (action) {
      case "edit":
        item?.sheet.render(true);
        break;
      case "delete":
        item?.deleteDialog();
        break;
      case "roll":
      case "rollItem":
        if (!this.document.isOwner && !game.user.isGM) return;
        if (item?.type === "ability") {
          const modifierInput = target.closest(".tears-talent-row")?.querySelector("[data-tears-probe-modifier]");
          const modifierText = String(modifierInput?.value ?? "0").trim().replace(/[−﹣－]/g, "-").replace(/[＋]/g, "+");
          if (modifierText !== "" && !/^[+-]?\d+$/.test(modifierText)) {
            ui.notifications.warn("Der Probenmodifikator muss eine ganze Zahl sein, z. B. +3 oder -5.");
            modifierInput?.focus();
            return;
          }
          const modifier = modifierText === "" ? 0 : Number(modifierText);
          if (!Number.isFinite(modifier) || !Number.isInteger(modifier)) {
            ui.notifications.warn("Der Probenmodifikator muss eine endliche ganze Zahl sein.");
            modifierInput?.focus();
            return;
          }
          if (modifierInput) modifierInput.value = "0";
          this.document.rollTalent(item, { modifier });
        } else if (item) item.roll();
        break;
      case "attack":
        if (!this.document.isOwner && !game.user.isGM) return;
        if (item?.type === "weapon") this.document.rollWeaponCheck(item, "attack");
        break;
      case "parry":
        if (!this.document.isOwner && !game.user.isGM) return;
        if (item?.type === "weapon") this.document.rollWeaponCheck(item, "parry");
        break;
      case "damage":
        if (!this.document.isOwner && !game.user.isGM) return;
        if (item?.type === "weapon") this.document.rollWeaponDamage(item, {formulaOverride:damageForWeapon(this.document,item)});
        break;
      case "criticalDamage":
        if (!this.document.isOwner && !game.user.isGM) return;
        if (item?.type === "weapon") this.document.rollWeaponDamage(item, { critical: true, formulaOverride:damageForWeapon(this.document,item) });
        break;
      case "initiative":
        if (!this.document.isOwner && !game.user.isGM) return;
        if (item?.type === "weapon") this.document.rollInitiative({ createCombatants: true, weaponId: item.id });
        break;
      case "equip":
        if (item && ['weapon', 'armor'].includes(item.type)) {
          item.update({ "system.equipped": !item.system.equipped });
        }
        break;
    }
  }

  /** Use a magic ability and publish its usage to chat. */
  async _onUseMagic(event, target) {
    event.preventDefault();
    const itemId = target.closest("[data-item-id]")?.dataset.itemId || target.dataset.itemId;
    const item = this.document.items.get(itemId);
    if (!item || item.type !== "magic") return;
    if (!game.user.isGM && !this.document.isOwner) {
      ui.notifications.warn(game.i18n.localize("HTBAH.ApplyDamageNoPermission"));
      return;
    }
    return item.useMagic();
  }

  /**
   * Handle effect actions
   */
  _onEffectAction(event, target) {
    const effectId = target.closest("[data-effect-id]")?.dataset.effectId;
    const action = target.dataset.subAction || target.dataset.action;
    const effect = this.document.effects.get(effectId);

    if (!effect) return;

    switch (action) {
      case "edit":
        effect.sheet.render(true);
        break;
      case "delete":
        effect.deleteDialog();
        break;
      case "toggle":
        effect.update({ disabled: !effect.disabled });
        break;
    }
  }

  /**
   * Handle condition toggling
   */
  _onToggleCondition(event, target) {
    const conditionId = target.dataset.conditionId;
    if (game.tears?.managers?.conditions) {
      game.tears.managers.conditions.toggleCondition(this.document, conditionId);
    }
  }

  /**
   * Handle quantity adjustments
   */
  async _onAdjustQuantity(event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const direction = target.dataset.direction;
    const item = this.document.items.get(itemId);

    if (!item) return;

    const currentQuantity = item.system.quantity || 0;
    const newQuantity = direction === "increase" ? currentQuantity + 1 : Math.max(0, currentQuantity - 1);
    
    await item.update({ "system.quantity": newQuantity });
  }

  /**
   * Handle using favorites
   */
  async _onUseFavorite(event, target) {
    if (!this.document.isOwner && !game.user.isGM) return;

    const { favoriteId } = target.closest("[data-favorite-id]").dataset;
    const favorite = await fromUuid(favoriteId, { relative: this.document });

    if (favorite instanceof Item) {
      return favorite.roll();
    }
    if (favorite instanceof ActiveEffect) {
      return favorite.update({ disabled: !favorite.disabled });
    }
  }

  /**
   * Handle removing header items
   */
  async _onRemoveHeaderItem(event, target) {
    const action = target.dataset.action;
    let slot, flagKey;
    
    if (action === "removeSkill") {
      slot = "ability";
      flagKey = "headerAbility";
    } else if (action === "removeWeapon") {
      slot = "weapon"; 
      flagKey = "headerWeapon";
    } else if (action === "removeParry") {
      slot = "parry";
      flagKey = "headerParry";
    }
    
    return this.document.unsetFlag("tears", flagKey);
  }

  /**
   * Set header item for a specific slot
   * @param {string} slot - The slot type ("ability", "weapon", or "parry")
   * @param {string} itemId - The ID of the item to set
   */
  async _setHeaderItem(slot, itemId) {
    
    // Validate the item exists and belongs to this actor
    const item = this.document.items.get(itemId);
    if (!item) {
      console.warn(`Item ${itemId} not found on actor ${this.document.name}`);
      ui.notifications.warn("Item not found on this character.");
      return false;
    }
    
    // Validate item type for the slot
    if (slot === "ability" && item.type !== "ability") {
      console.warn(`Cannot set ${item.type} item in ability slot`);
      ui.notifications.warn("Only abilities can be placed in the ability slot.");
      return false;
    }
    
    if (slot === "weapon" && item.type !== "weapon") {
      console.warn(`Cannot set ${item.type} item in weapon slot`);
      ui.notifications.warn("Only weapons can be placed in the weapon slot.");
      return false;
    }

    if (slot === "parry" && item.type !== "ability") {
      console.warn(`Cannot set ${item.type} item in parry slot`);
      ui.notifications.warn("Only abilities can be placed in the parry slot.");
      return false;
    }
    
    // Set the appropriate flag
    let flagKey;
    if (slot === "ability") flagKey = "headerAbility";
    else if (slot === "weapon") flagKey = "headerWeapon";
    else if (slot === "parry") flagKey = "headerParry";
    
    return this.document.setFlag("tears", flagKey, itemId);
  }

  /**
   * Handle favorite removal
   */
  _onRemoveFavorite(event, target) {
    const { favoriteId } = target.closest("[data-favorite-id]")?.dataset ?? {};
    if (!favoriteId) return;
    return this.document.system.removeFavorite(favoriteId);
  }

  /**
   * Handle document creation
   */
  async _onCreateDocument(event, target) {
    const documentClass = target.dataset.documentClass ?? "Item";
    const requestedType = target.dataset.type ?? "item";

    let systemData = {};
    try {
      const rawSystem = target.dataset.system;
      if (rawSystem) systemData = JSON.parse(rawSystem);
    } catch (err) {
      console.warn("Invalid JSON in data-system attribute:", target.dataset.system, err);
    }

    // Ability creation and other specialized actions retain the original type flow.
    const chooseItemType = documentClass === "Item" && requestedType === "item";
    return new Promise(resolve => {
      const dialog = new NameInputDialog({
        defaultName: "",
        initialType: chooseItemType ? "" : requestedType,
        itemPicker: chooseItemType,
        onSubmit: async selection => {
          const isWeaponSelection = (chooseItemType && selection?.type === "weapon") || requestedType === "weapon";
          const weaponFields = isWeaponSelection ? {
            weaponType: selection.weaponType,
            weaponCategory: selection.weaponCategory || "other",
            attackMode: selection.attackMode || "melee"
          } : {};
          const armorFields = chooseItemType && selection?.type === "armor" ? {
            armorType: selection.armorType || "vest",
            armorLocation: selection.armorLocation || "torso"
          } : {};
          const data = chooseItemType
            ? { name: selection.name, type: selection.type, system: { ...systemData, icon: selection.icon, ...weaponFields, ...armorFields } }
            : isWeaponSelection
              ? { name: selection.name, type: "weapon", system: { ...systemData, ...weaponFields } }
              : { name: selection, type: requestedType, system: systemData };
          try {
            const created = await this.document.createEmbeddedDocuments(documentClass, [data]);
            if ((requestedType === "magic" || created[0]?.type === "weapon") && created[0]) created[0].sheet.render(true);
            resolve(created);
          } catch (error) {
            console.error("HowToBeAHero | Could not create child document:", error);
            ui.notifications.error(game.i18n.localize("HTBAH.Magic.CreateFailed"));
            resolve([]);
          }
        }
      });
      dialog.render(true);
    });
  }

  /**
   * Handle portrait display or editing
   */
  _onChooseGalleryImage() {
    if (!this.isEditable || this._mode !== this.constructor.MODES.EDIT) {
      ui.notifications?.warn("Aktiviere zuerst den Bearbeitungsmodus, um das Porträt zu ändern.");
      return;
    }
    const category = getTearsGalleryCategory(this.document);
    openTearsImageGallery({
      category,
      current: this.document.img,
      onSelect: async path => {
        try {
          const update = { img: path, "flags.tears.galleryCategory": category };
          if (this.document.isToken) update["texture.src"] = path;
          else update["prototypeToken.texture.src"] = path;
          await this.document.update(update);
          ui.notifications?.info("Porträt aus der T.E.A.R.S.-Galerie übernommen.");
        } catch (error) {
          console.error("T.E.A.R.S. | Could not update actor portrait from gallery:", error);
          ui.notifications?.error("Das Porträt konnte nicht übernommen werden.");
        }
      }
    });
  }

  _onShowPortrait(event, target) {
    const showTokenPortrait = this.document.getFlag("tears", "showTokenPortrait") === true;
    const token = this.document.isToken ? this.document.token : this.document.prototypeToken;
    const img = showTokenPortrait ? token.texture.src : this.document.img;
    
    // If in edit mode, open file picker to change the image
    if (this._mode === this.constructor.MODES.EDIT) {
      const fp = new FilePicker({
        type: "image",
        current: img,
        callback: (path) => {
          if (showTokenPortrait) {
            // Update token image
            const updateData = this.document.isToken 
              ? { "texture.src": path }
              : { "prototypeToken.texture.src": path };
            this.document.update(updateData);
          } else {
            // Update actor image
            this.document.update({ img: path });
          }
        }
      });
      fp.render(true);
    } else {
      // In play mode, show the image popup
      new ImagePopout(img, { title: this.document.name, uuid: this.document.uuid }).render(true);
    }
  }

  /**
   * Apply item tooltips
   */
  _applyItemTooltips(element) {
    if ("tooltip" in element.dataset) return;
    const target = element.closest("[data-item-id], [data-uuid]");
    let uuid = target.dataset.uuid;
    if (!uuid) {
      const item = this.document.items.get(target.dataset.itemId);
      uuid = item?.uuid;
    }
    if (!uuid) return;
    element.dataset.tooltip = `
      <section class="loading" data-uuid="${uuid}"><i class="fas fa-spinner fa-spin-pulse"></i></section>
    `;
    element.dataset.tooltipClass = "how-to-be-a-hero-tooltip item-tooltip";
    element.dataset.tooltipDirection ??= "LEFT";
  }

  /**
   * Apply reference tooltips
   */
  _applyReferenceTooltips(element) {
    if ("tooltip" in element.dataset) return;
    const uuid = element.dataset.referenceTooltip;
    element.dataset.tooltip = `
      <section class="loading" data-uuid="${uuid}"><i class="fas fa-spinner fa-spin-pulse"></i></section>
    `;
  }

  /**
   * Handle window resize
   */
  _onResize(event) {
    super._onResize(event);
    const { width, height } = this.position;
    const key = `character${this.document.limited ? ":limited" : ""}`;
    if (this._compactMode) return;
    // Keep the normal window dimensions separate from combat view.
    const prefs = game.user.getFlag("tears", `sheetPrefs.${key}`) ?? {};
    if (Number.isFinite(width) && Number.isFinite(height) && height >= 400 && !this.element?.classList.contains("minimized")) {
      game.user.setFlag("tears", `sheetPrefs.${key}`, { ...prefs, width, height });
    }
  }

  /**
   * Handle drop events for favorites and header items
   */
  async _onDropItem(event, data) {
    if (!event.target.closest(".favorites")) {
      // Check if this is a same-actor drop to prevent duplication
      if (data.type === "Item" && data.sourceActorId === this.document.id) {
        return false; // Prevent the default behavior
      }
      return super._onDropItem(event, data);
    }
    
    // For favorites, store the reference
    event.preventDefault();
    const itemId = data.uuid.split('.').pop();
    const item = this.document.items.get(itemId);
    return this._onDropFavorite(event, { type: item?.type || "item", id: itemId });
  }

  /**
   * Handle dropping favorites
   */
  async _onDropFavorite(event, favorite) {
    event.preventDefault();
    event.stopPropagation();

    // Check if it's already a favorite
    if (this.document.system.hasFavorite(favorite.id)) {
      return this._onSortFavorites(event, favorite.id);
    }

    // Add as favorite using the item ID
    const item = this.document.items.get(favorite.id);
    return this.document.system.addFavorite({
      type: item?.type || "item",
      id: `Actor.${this.document.id}.Item.${favorite.id}`
    });
  }

  /**
   * Handle sorting favorites
   */
  async _onSortFavorites(event, srcId) {
    const dropTarget = event.target.closest("[data-favorite-id]");
    if (!dropTarget) return;
    
    const targetId = dropTarget.dataset.favoriteId;
    if (srcId === targetId) return;

    const favorites = await Promise.all(this.document.system.favorites.map(async f => {
      if (f.id === targetId || f.id === srcId) {
        const resolved = await fromUuid(f.id);
        return { ...f, resolved };
      }
      return f;
    }));

    const source = favorites.find(f => f.id === srcId);
    const target = favorites.find(f => f.id === targetId);
    const siblings = favorites.filter(f => f.id !== srcId);

    const updates = SortingHelpers.performIntegerSort(source, { target, siblings });
    const favoritesMap = favorites.reduce((map, f) => map.set(f.id, { ...f }), new Map());
    
    for (const { target, update } of updates) {
      const favorite = favoritesMap.get(target.id);
      foundry.utils.mergeObject(favorite, update);
    }

    return this.document.update({ "system.favorites": Array.from(favoritesMap.values()) });
  }

  /**
   * Roll header ability item
   */
  async _onRollHeaderAbility(event, target) {
    const item = this.document.items.get(this.document.getFlag("tears", "headerAbility"));
    if (!item) return;
    return item.roll();
  }

  /**
   * Roll header weapon item
   */
  async _onRollHeaderWeapon(event, target) {
    const item = this.document.items.get(this.document.getFlag("tears", "headerWeapon"));
    if (!item) return;
    return item.roll();
  }

  /**
   * Roll header parry item with parry context
   */
  async _onRollHeaderParry(event, target) {
    const item = this.document.items.get(this.document.getFlag("tears", "headerParry"));
    if (!item) return;
    return item.roll({ isParry: true });
  }

  /**
   * Roll initiative for this actor
   */
  /**
   * Toggle hit points edit mode
   */
  _onToggleEditHP(event, target) {
    const isEditing = target.dataset.edit === "true";
    const input = target.querySelector('input[name="system.attributes.health.value"]');
    const span = target.querySelector('.value');
    
    if (isEditing) {
      span.style.display = 'none';
      input.style.display = 'inline';
      input.focus();
      target.dataset.edit = "false";
    } else {
      span.style.display = 'inline';
      input.style.display = 'none';
      target.dataset.edit = "true";
    }
  }

  /**
   * Toggle mana points edit mode
   */
  _onToggleEditMana(event, target) {
    const isEditing = target.dataset.edit === "true";
    const input = target.querySelector('input[name="system.attributes.mana.value"]');
    const span = target.querySelector('.value');
    
    if (isEditing) {
      span.style.display = 'none';
      input.style.display = 'inline';
      input.focus();
      target.dataset.edit = "false";
    } else {
      span.style.display = 'inline';
      input.style.display = 'none';
      target.dataset.edit = "true";
    }
  }
}
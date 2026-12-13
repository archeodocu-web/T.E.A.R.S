import { HowToBeAHeroItem } from '../documents/item.mjs';
import { ITEM_ICON_CATALOG, resolveItemIconPath } from '../helpers/item-icons.mjs';
import { MAGIC_ICON_CATALOG } from '../helpers/magic-icons.mjs';
import { TEARS_WEAPON_TALENTS, normalizeTearsWeaponTalentName } from '../helpers/config.mjs';

const { HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * HowToBeAHero Item Sheet - AppV2 Implementation
 * @extends {foundry.applications.sheets.ItemSheetV2}
 */
export class HowToBeAHeroItemSheet extends HandlebarsApplicationMixin(foundry.applications.sheets.ItemSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["tears", "sheet", "item"],
    position: {
      width: 760,
      height: 620
    },
    window: {
      resizable: true
    },
    actions: {
      effectControl: this.prototype._onEffectControl,
      editDescription: this.prototype._onEditDescription,
      updateValue: this.prototype._onUpdateValue,
      showPortrait: this.prototype._onShowPortrait,
      openItemIconGallery: this.prototype._onOpenItemIconGallery,
      rollItem: this.prototype._onRollItem,
      selectItemIcon: this.prototype._onSelectItemIcon
    }
  };

  static PARTS = {
    form: {
      template: "systems/tears/templates/item/item-sheet.hbs",
      scrollable: [".tab[data-tab=description] .editor-content"]
    }
  };

  /**
   * Embedded inventory items follow the ownership of their parent Actor.
   * This lets a player with OWNER permission on their character edit its items
   * without requiring GM privileges. World Items continue to use Foundry's
   * standard ItemSheetV2 permission threshold.
   */
  get isEditable() {
    const item = this.document;
    const parentActor = item?.isEmbedded ? item.actor : null;
    if (parentActor) return Boolean(game.user.isGM || parentActor.isOwner || item.isOwner);
    return super.isEditable;
  }

  get title() {
    return this.document.name;
  }

  /** @override */
  async _prepareContext(options) {
    try {
      const context = await super._prepareContext(options);
      const item = this.document;

      this._prepareBaseItemData(context, item);
      this._prepareGameConfig(context);
      this._prepareAdditionalData(context, item);
      
      // Add dice type options for selects
      context.diceTypes = {
        "d4": "d4",
        "d6": "d6",
        "d8": "d8", 
        "d10": "d10",
        "d12": "d12",
        "d20": "d20",
        "d100": "d100"
      };

      // Add armor type options
      context.armorTypes = {
        "light": "Leichte Rüstung",
        "medium": "Mittlere Rüstung",
        "heavy": "Schwere Rüstung",
        "shield": "Schild",
        "gloves": "Handschuhe",
        "boots": "Stiefel",
        "armguards": "Armschutz",
        "hipguards": "Hüftschutz",
        "legguards": "Beinschutz",
        "helmet": "Helm",
        "vest": "Weste / Brustschutz",
        "clothing": "Allgemeine Kleidung",
        "cloak": "Umhang"
      };
      context.armorLocations = {
        "hands": "Hände / Handschuhe",
        "arms": "Arme",
        "feet": "Füße / Stiefel",
        "legs": "Beine",
        "head": "Kopf",
        "torso": "Torso",
        "hips": "Hüfte"
      };
      
      // Prepares active effects but is not used for items at the moment!!!
      //context.effects = game.tears.managers.effects.prepareActiveEffectCategories(this.document.effects);

      // Ensure item type is available for template partials
      context.itemType = this._getLocalizedItemType(item);
      context.document = this.document; // Ensure document is available in template
      context.editable = this.isEditable;
      context.iconCatalog = this._getAvailableIcons(item.type);
      context.weaponTalents = TEARS_WEAPON_TALENTS;
      context.weaponTypeSelection = normalizeTearsWeaponTalentName(item.system?.weaponType);
      context.selectedIcon = item.system?.icon ? resolveItemIconPath(item.system.icon, item.type) : "";
      context.displayImage = resolveItemIconPath(item.system?.icon || item.img, item.type);

      // Ensure rollable property exists with proper default for template rendering
      if (this.document.system.rollable === undefined) {
        // Set default rollable state based on item type for template
        const defaultRollable = this.document.type === 'weapon' || this.document.type === 'ability';
        console.log(`HowToBeAHero | Setting default rollable to ${defaultRollable} for ${this.document.type} item template`);
        
        // Set context for template rendering only
        context.system.rollable = defaultRollable;
      }

      return context;
    } catch (error) {
      console.error('Error in _prepareContext:', error);
      throw error;
    }
  }

  _prepareBaseItemData(context, item) {
    const source = item.toObject();
    
    context.source = source.system;
    context.system = item.system;
    context.flags = item.flags;
    context.labels = item.labels;
    context.isEmbedded = item.isEmbedded;
    context.rollData = item.getRollData();
    context.user = game.user;
  }

  _prepareGameConfig(context) {
    context.config = CONFIG.TEARS;
  }

  _prepareAdditionalData(context, item) {
    context.itemType = this._getLocalizedItemType(item);
    context.concealDetails = !game.user.isGM;
  }

  _getLocalizedItemType(item) {
    const label = item.type === "magic" ? "HTBAH.MagicAbility" : CONFIG.Item.typeLabels?.[item.type];
    return label ? game.i18n.localize(label) : item.type;
  }

  _getAvailableIcons(type = this.document.type) {
    if (type === "magic") return MAGIC_ICON_CATALOG;
    return ITEM_ICON_CATALOG.filter(icon => icon.type === type);
  }

  /** @override */
  _onRender(context, options) {
    super._onRender(context, options);
    
    // Everything below here is only needed if the sheet is editable
    if (!this.isEditable) return;

    // Setup form input handling for automatic saving
    this._setupFormHandling();

    // Save and normalize the T.E.A.R.S. weapon talent immediately. This is
    // explicit because a weapon cannot be rolled until it is linked to a
    // canonical T.E.A.R.S. weapon talent.
    const weaponTalentSelect = this.element.querySelector('select[name="system.weaponType"]');
    if (weaponTalentSelect && this.document.type === "weapon" && !weaponTalentSelect.value) {
      weaponTalentSelect.classList.add("tears-weapon-needs-talent");
      weaponTalentSelect.title = "Bitte ordne diese Waffe einem T.E.A.R.S.-Waffentalent zu.";
      window.setTimeout(() => {
        if (this.rendered && !weaponTalentSelect.value) {
          weaponTalentSelect.focus();
          weaponTalentSelect.scrollIntoView?.({ block: "center", behavior: "smooth" });
        }
      }, 80);
    }
    if (weaponTalentSelect && !weaponTalentSelect.dataset.tearsBound) {
      weaponTalentSelect.dataset.tearsBound = "true";
      weaponTalentSelect.addEventListener("change", async () => {
        const normalized = normalizeTearsWeaponTalentName(weaponTalentSelect.value);
        weaponTalentSelect.value = normalized;
        try {
          if (!normalized) throw new Error("Bitte wähle ein Waffentalent aus.");
          await this.document.update({ "system.weaponType": normalized });
          // Refresh the selected value from the persisted document after saving.
          weaponTalentSelect.value = normalizeTearsWeaponTalentName(this.document.system?.weaponType);
          weaponTalentSelect.classList.remove("tears-weapon-needs-talent");
          ui.notifications.info(`Waffe mit „${normalized}“ verknüpft.`);
        } catch (error) {
          console.error("T.E.A.R.S. | Could not save weapon talent assignment:", error);
          ui.notifications.error("Die Waffentalent-Zuordnung konnte nicht gespeichert werden.");
        }
      });
    }

    // T.E.A.R.S. ranged weapons receive an editable starter ladder. The rulebook
    // gives the distance classes and a sample 5/4/3/2/1 ladder, but does not
    // prescribe weapon-specific bow/crossbow profiles.
    const armorTypeSelect = this.element.querySelector('select[name="system.armorType"]');
    const armorLocationSelect = this.element.querySelector('select[name="system.armorLocation"]');
    const armorTypeLocations = { gloves: "hands", boots: "feet", armguards: "arms", hipguards: "hips", legguards: "legs", helmet: "head", vest: "torso", clothing: "torso", cloak: "torso" };
    if (armorTypeSelect && armorLocationSelect && !armorTypeSelect.dataset.tearsArmorBound) {
      armorTypeSelect.dataset.tearsArmorBound = "true";
      armorTypeSelect.addEventListener("change", async () => {
        const inferredLocation = armorTypeLocations[armorTypeSelect.value];
        if (!inferredLocation) return;
        armorLocationSelect.value = inferredLocation;
        try { await this.document.update({ "system.armorLocation": inferredLocation }); }
        catch (error) { console.error("T.E.A.R.S. | Armor location could not be saved", error); }
      });
    }

    const attackModeSelect = this.element.querySelector('select[name="system.attackMode"]');
    const weaponCategorySelect = this.element.querySelector('select[name="system.weaponCategory"]');
    const bayonetConfig = this.element.querySelector(".tears-bayonet-config");
    const isFirearmCategory = value => String(value || "").startsWith("firearm-");
    const syncBayonetVisibility = () => {
      if (bayonetConfig) bayonetConfig.hidden = !isFirearmCategory(weaponCategorySelect?.value);
    };
    if (weaponCategorySelect && !weaponCategorySelect.dataset.tearsBound) {
      weaponCategorySelect.dataset.tearsBound = "true";
      const categoryMap = {
        "firearm-pistol": { mode: "ranged", talent: "Schusswaffen Pistolen" },
        "firearm-rifle": { mode: "ranged", talent: "Schusswaffen Gewehre" },
        "firearm-shotgun": { mode: "ranged", talent: "Schusswaffen Gewehre" },
        "bow": { mode: "ranged", talent: "Bögen" },
        "crossbow": { mode: "ranged", talent: "Bögen" },
        "thrown": { mode: "ranged", talent: "Wurfwaffen" },
        "melee-blunt": { mode: "melee", talent: "Nahkampfwaffen stumpf" },
        "melee-edged": { mode: "melee", talent: "Klingenwaffen" },
        "melee-pointed": { mode: "melee", talent: "Nahkampfwaffen spitz" }
      };
      // Migrate legacy items whose only category clue is their linked weapon talent.
      if ((this.document.system?.weaponCategory || "other") === "other") {
        const legacyTalent = normalizeTearsWeaponTalentName(this.document.system?.weaponType);
        const inferred = /Schusswaffen Pistolen/i.test(legacyTalent) ? "firearm-pistol"
          : /Schusswaffen Gewehre/i.test(legacyTalent) ? "firearm-rifle"
          : /^Bögen$/i.test(legacyTalent) ? "bow"
          : /^Wurfwaffen$/i.test(legacyTalent) ? "thrown"
          : /Nahkampfwaffen stumpf/i.test(legacyTalent) ? "melee-blunt"
          : /Klingenwaffen/i.test(legacyTalent) ? "melee-edged"
          : /Nahkampfwaffen spitz/i.test(legacyTalent) ? "melee-pointed" : "other";
        if (inferred !== "other") {
          weaponCategorySelect.value = inferred;
          const mapped = categoryMap[inferred];
          if (attackModeSelect) attackModeSelect.value = mapped.mode;
          this.document.update({ "system.weaponCategory": inferred, "system.attackMode": mapped.mode }).catch(error => console.warn("T.E.A.R.S. | Legacy weapon category migration failed", error));
        }
      }
      weaponCategorySelect.addEventListener("change", async () => {
        const mapped = categoryMap[weaponCategorySelect.value];
        syncBayonetVisibility();
        if (!mapped) {
          const bayonetInput = this.element.querySelector('input[name="system.bayonetMounted"]');
          if (bayonetInput?.checked) {
            bayonetInput.checked = false;
            await this.document.update({ "system.bayonetMounted": false });
          }
          return;
        }
        try {
          if (!isFirearmCategory(weaponCategorySelect.value)) {
            const bayonetInput = this.element.querySelector('input[name="system.bayonetMounted"]');
            if (bayonetInput?.checked) {
              bayonetInput.checked = false;
              await this.document.update({ "system.bayonetMounted": false });
            }
          }
          if (attackModeSelect) attackModeSelect.value = mapped.mode;
          const talentSelect = this.element.querySelector('select[name="system.weaponType"]');
          if (talentSelect) talentSelect.value = mapped.talent;
          await this.document.update({ "system.weaponCategory": weaponCategorySelect.value, "system.attackMode": mapped.mode, "system.weaponType": mapped.talent });
          ui.notifications.info(`Waffenkategorie gesetzt: ${weaponCategorySelect.selectedOptions[0]?.textContent || weaponCategorySelect.value}.`);
        } catch (error) {
          console.error("T.E.A.R.S. | Waffenkategorie konnte nicht gespeichert werden", error);
          ui.notifications.error("Waffenkategorie konnte nicht gespeichert werden.");
        }
      });
    }
    syncBayonetVisibility();
    const bayonetToggle = this.element.querySelector('input[name="system.bayonetMounted"]');
    if (bayonetToggle && !bayonetToggle.dataset.tearsBound) {
      bayonetToggle.dataset.tearsBound = "true";
      bayonetToggle.addEventListener("change", async () => {
        if (bayonetToggle.checked && !isFirearmCategory(weaponCategorySelect?.value) && !/^Schusswaffen\b/i.test(String(this.document.system?.weaponType || ""))) {
          bayonetToggle.checked = false;
          await this.document.update({ "system.bayonetMounted": false });
          ui.notifications.warn("Ein Bajonett kann hier nur an einer als Schusswaffe kategorisierten Waffe angebracht werden.");
          return;
        }
      });
    }
    const applyDistanceLadder = async values => {
      const update = {};
      ["5m", "10m", "25m", "50m", "100m"].forEach((distance, index) => {
        update[`system.distance${distance}`] = Number(values[index]) || 0;
        const input = this.element.querySelector(`input[name="system.distance${distance}"]`);
        if (input) input.value = String(update[`system.distance${distance}`]);
      });
      await this.document.update(update);
    };
    const getWeaponTalentBudget = () => {
      const actor = this.document.actor;
      const talentName = normalizeTearsWeaponTalentName(this.document.system?.weaponType);
      const talent = actor?.items?.find(item => item.type === "ability" && normalizeTearsWeaponTalentName(item.name) === talentName);
      if (!talent) return 0;
      const total = Math.max(Number(talent.system?.value) || 0, Number(talent.system?.professionBonus) || 0)
        + (Number(talent.system?.professionVariableBonus) || 0) + (Number(talent.system?.hobbyBonus) || 0);
      return Math.max(0, total - (Number(this.document.system?.parryValue) || 0));
    };
    const makeAutomaticLadder = budget => {
      const weights = [5, 4, 3, 2, 1];
      const values = weights.map(weight => Math.floor(Math.max(0, budget) * weight / 15));
      let remainder = Math.max(0, Math.floor(budget)) - values.reduce((sum, value) => sum + value, 0);
      for (let index = 0; remainder > 0 && index < values.length; index++, remainder--) values[index] += 1;
      return values;
    };
    const distancePreset = this.element.querySelector("select[data-tears-distance-preset]");
    if (distancePreset && !distancePreset.dataset.tearsBound) {
      distancePreset.dataset.tearsBound = "true";
      distancePreset.addEventListener("change", async () => {
        if (distancePreset.value === "standard") await applyDistanceLadder([5, 4, 3, 2, 1]);
        else if (distancePreset.value === "auto") {
          const budget = getWeaponTalentBudget();
          if (budget <= 0) { ui.notifications.warn("Bitte zuerst ein Waffentalent zuordnen und Talentpunkte vergeben."); return; }
          await applyDistanceLadder(makeAutomaticLadder(budget));
        }
      });
    }
    if (attackModeSelect && !attackModeSelect.dataset.tearsBound) {
      attackModeSelect.dataset.tearsBound = "true";
      attackModeSelect.addEventListener("change", async () => {
        if (attackModeSelect.value !== "ranged") return;
        const keys = ["5m", "10m", "25m", "50m", "100m"];
        const existing = keys.map(key => Number(this.document.system?.[`distance${key}`]) || 0);
        if (existing.every(value => value === 0)) {
          const budget = getWeaponTalentBudget();
          if (budget > 0) {
            await applyDistanceLadder(makeAutomaticLadder(budget));
            if (distancePreset) distancePreset.value = "auto";
          } else if (distancePreset) {
            distancePreset.value = "auto";
            ui.notifications.info("Wähle zuerst ein Waffentalent. Danach werden die Distanzklassen automatisch verteilt.");
          }
        }
      });
    }
    // Also repair an older ranged weapon the first time its sheet is opened,
    // but never overwrite an existing custom distance allocation.
    if (attackModeSelect?.value === "ranged") {
      const existing = ["5m", "10m", "25m", "50m", "100m"].map(key => Number(this.document.system?.[`distance${key}`]) || 0);
      const budget = getWeaponTalentBudget();
      if (existing.every(value => value === 0) && budget > 0) {
        applyDistanceLadder(makeAutomaticLadder(budget)).then(() => {
          if (distancePreset) distancePreset.value = "auto";
        }).catch(error => {
          console.error("T.E.A.R.S. | Automatische Distanzklassen konnten nicht gespeichert werden.", error);
          ui.notifications.error("Distanzklassen konnten nicht automatisch vorbelegt werden.");
        });
      }
    }

    // Show or hide the configured magic-effect fields when the effect type changes.
    const effectTypeSelect = this.element.querySelector('select[name="system.effectType"]');
    const effectFields = this.element.querySelector('.magic-effect-fields');
    if (effectTypeSelect && effectFields) {
      const updateMagicEffectVisibility = () => {
        effectFields.hidden = effectTypeSelect.value === "none";
      };
      updateMagicEffectVisibility();
      effectTypeSelect.addEventListener('change', updateMagicEffectVisibility);
    }

    // Handle rollable checkbox changes
    const rollableCheckbox = this.element.querySelector('input[name="system.rollable"]');
    if (rollableCheckbox) {
      // Remove any existing event listeners to prevent duplicates
      rollableCheckbox.removeEventListener('change', this._onRollableChange.bind(this));
      
      // Add the event listener with proper binding
      this._rollableChangeHandler = this._onRollableChange.bind(this);
      rollableCheckbox.addEventListener('change', this._rollableChangeHandler);
      
      // Set initial height based on rollable state
      const isRollable = this.document.system.rollable ?? (this.document.type === 'weapon' || this.document.type === 'ability');
      this._updateSheetHeight(isRollable);
    }

    // Handle roll field changes for all item types that have roll fields
    const itemTypesWithRolls = ['weapon', 'item', 'consumable', 'tool', 'magic'];
    if (itemTypesWithRolls.includes(this.document.type)) {
      this.element.querySelectorAll('input[name="system.roll.diceNum"], select[name="system.roll.diceSize"]').forEach(input => {
        input.addEventListener('change', this._onUpdateRollFields.bind(this));
      });
    }

    // Update calculated value display when base value changes
    const valueInput = this.element.querySelector('input[name="system.value"]');
    if (valueInput) {
      valueInput.addEventListener('change', (event) => {
        const calculatedValueInput = this.element.querySelector('input[name="system.calculatedValue"]');
        if (calculatedValueInput) {
          calculatedValueInput.value = this.document.calculatedValue;
        }
      });
    }

  }

  /**
   * Setup form input handling for ApplicationV2
   */
  _setupFormHandling() {
    console.log("HowToBeAHero | Setting up item sheet form handling");
    
    // Handle all input changes for automatic saving
    this.element.querySelectorAll('input[type="text"], input[type="number"], textarea, select').forEach(input => {
      // Skip inputs that shouldn't auto-save (like disabled fields or rollable checkbox)
      if (input.name && (input.name.startsWith('system.') || input.name === 'name') && !input.disabled && input.name !== 'system.rollable' && input.name !== 'system.weaponType') {
        input.addEventListener('change', this._onFormInput.bind(this));
        input.addEventListener('blur', this._onFormInput.bind(this)); // Also save on blur
      }
    });
    
    // Handle checkbox inputs separately (they don't have blur events)
    this.element.querySelectorAll('input[type="checkbox"]').forEach(input => {
      if (input.name && input.name.startsWith('system.') && input.name !== 'system.rollable') {
        input.addEventListener('change', this._onFormInput.bind(this));
      }
    });
  }

  /**
   * Handle form input changes
   */
  async _onFormInput(event) {
    if (!this.isEditable) return;
    const target = event.target;
    const name = target.name;
    const value = target.value;
    
    console.log(`HowToBeAHero | Item form input changed: ${name} = ${value}`);
    
    if (!name || !(name.startsWith('system.') || name === 'name')) return;
    
    // Create update data
    const updateData = {};
    
    // Handle different data types
    let processedValue = value;
    if (name === "system.weaponType") processedValue = normalizeTearsWeaponTalentName(value);
    if (target.type === "number" || target.dataset.dtype === "Number") {
      processedValue = Number(value) || 0;
    } else if (target.type === "checkbox" || target.dataset.dtype === "Boolean") {
      processedValue = Boolean(target.checked);
    }
    
    updateData[name] = processedValue;
    
    try {
      console.log("HowToBeAHero | Updating item with:", updateData);
      await this.document.update(updateData);
    } catch (error) {
      console.error("HowToBeAHero | Error updating item:", error);
      ui.notifications.error("Failed to save changes.");
    }
  }
  
  async _onUpdateRollFields(event) {
    event.preventDefault();
    
    // Check if roll object exists
    if (!this.document.system.roll) {
      console.warn(`HowToBeAHero | No roll data found for item ${this.document.name}`);
      return;
    }
    
    // Get current values from form inputs (they may have changed but not saved yet)
    const diceNumInput = this.element.querySelector('input[name="system.roll.diceNum"]');
    const diceSizeInput = this.element.querySelector('select[name="system.roll.diceSize"]');
    
    const diceNum = diceNumInput ? parseInt(diceNumInput.value) || 1 : this.document.system.roll.diceNum || 1;
    const diceSize = diceSizeInput ? diceSizeInput.value || 'd10' : this.document.system.roll.diceSize || 'd10';
                    
    // Create new formula without bonus (bonus will be added at roll time)
    const formula = `${diceNum}${diceSize}`;
    
    console.log(`HowToBeAHero | Updating formula to: ${formula}`);
  
    // Update the formula display
    const formulaInput = this.element.querySelector('input[name="system.formula"]');
    if (formulaInput) {
      formulaInput.value = formula;
    }
    
    // Save the formula to the document
    try {
      await this.document.update({"system.formula": formula});
    } catch (error) {
      console.error("HowToBeAHero | Error updating formula:", error);
    }
  }


  /**
   * Handle active effect actions
   * @param {Event} event The originating click event
   * @param {HTMLElement} target The clicked element
   * @private
   */
  _onEffectControl(event, target) {
    event.preventDefault();
    const effectId = target.closest('li')?.dataset.effectId;
    const effect = this.document.effects.get(effectId);
    const action = target.dataset.subAction || target.dataset.action;

    switch (action) {
      case "create":
        return this.document.createEmbeddedDocuments("ActiveEffect", [{
          name: "New Effect",
          label: "New Effect", // Foundry V13 compatibility
          img: "icons/svg/aura.svg",
          icon: "icons/svg/aura.svg", // Foundry V13 compatibility
          showIcon: CONST.ACTIVE_EFFECT_SHOW_ICON?.ALWAYS ?? 2,
          origin: this.document.uuid,
          disabled: false
        }]);
      case "edit":
        return effect.sheet.render(true);
      case "delete":
        return effect.delete();
      case "toggle":
        return effect.update({disabled: !effect.disabled});
    }
  }

  /**
   * Handle description editing
   */
  _onEditDescription(event, target) {
    this.editingDescriptionTarget = target.dataset.target;
    this.render();
  }

  /**
   * Handle value updates
   */
  _onUpdateValue(event, target) {
    const newBaseValue = Number(target.value);
    const calculatedValueInput = this.element.querySelector('input[name="system.calculatedValue"]');
    if (calculatedValueInput) {
      calculatedValueInput.value = this.document.calculatedValue;
    }
  }

  /**
   * Open a wide, searchable SVG gallery for the current Item type.
   * The native HTML dialog avoids sending users to Foundry's file browser
   * when they only want to change the inventory silhouette.
   */
  async _onOpenItemIconGallery(event) {
    event.preventDefault();
    if (!this.isEditable) {
      ui.notifications.warn(game.i18n.localize("HTBAH.ItemEditPermissionDenied"));
      return;
    }

    const icons = this._getAvailableIcons(this.document.type);
    if (!icons.length) {
      ui.notifications.warn(game.i18n.localize("HTBAH.ItemIconNoOptions"));
      return;
    }

    document.querySelectorAll("dialog.htbah-item-icon-picker").forEach(dialog => dialog.remove());

    const dialog = document.createElement("dialog");
    dialog.className = "htbah-item-icon-picker";
    dialog.setAttribute("aria-labelledby", "htbah-item-icon-picker-title");

    const panel = document.createElement("div");
    panel.className = "htbah-item-icon-picker__panel";

    const header = document.createElement("header");
    header.className = "htbah-item-icon-picker__header";
    const title = document.createElement("h2");
    title.id = "htbah-item-icon-picker-title";
    title.textContent = `${game.i18n.localize("HTBAH.ItemIcon")} – ${this.document.name}`;
    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "htbah-item-icon-picker__close";
    closeButton.textContent = "×";
    closeButton.setAttribute("aria-label", game.i18n.localize("Close"));
    closeButton.addEventListener("click", () => dialog.close());
    header.append(title, closeButton);

    const toolbar = document.createElement("div");
    toolbar.className = "htbah-item-icon-picker__toolbar";
    const search = document.createElement("input");
    search.type = "search";
    search.className = "htbah-item-icon-picker__search";
    search.placeholder = game.i18n.localize("HTBAH.SearchIcons");
    search.setAttribute("aria-label", game.i18n.localize("HTBAH.SearchIcons"));
    const resetButton = document.createElement("button");
    resetButton.type = "button";
    resetButton.className = "htbah-item-icon-picker__reset";
    resetButton.textContent = game.i18n.localize("HTBAH.ItemIconUseOriginal");
    resetButton.addEventListener("click", async () => {
      await this._saveItemIcon("");
      dialog.close();
    });
    toolbar.append(search, resetButton);

    const grid = document.createElement("div");
    grid.className = "htbah-item-icon-picker__grid";
    const selectedPath = this.document.system?.icon ?? "";

    for (const icon of icons) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "htbah-icon-choice";
      button.dataset.iconName = icon.name;
      button.classList.toggle("selected", icon.path === selectedPath);
      button.setAttribute("aria-pressed", String(icon.path === selectedPath));
      button.title = icon.name;

      const image = document.createElement("img");
      image.src = icon.path;
      image.alt = "";
      image.loading = "lazy";
      const label = document.createElement("span");
      label.textContent = icon.name;
      button.append(image, label);
      button.addEventListener("click", async () => {
        await this._saveItemIcon(icon.path);
        dialog.close();
      });
      grid.append(button);
    }

    search.addEventListener("input", () => {
      const query = search.value.trim().toLocaleLowerCase(game.i18n.lang || undefined);
      grid.querySelectorAll("button").forEach(button => {
        const name = (button.dataset.iconName || "").toLocaleLowerCase(game.i18n.lang || undefined);
        button.hidden = Boolean(query) && !name.includes(query);
      });
    });

    panel.append(header, toolbar, grid);
    dialog.append(panel);
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
    search.focus();
  }

  /** Persist the inventory SVG and keep the two sheet previews in sync. */
  async _saveItemIcon(iconPath) {
    try {
      const updates = { "system.icon": iconPath };
      if (this.document.type === "armor" && iconPath) {
        const filename = String(iconPath).split("/").pop().toLowerCase();
        const iconArmorDefaults = {
          "gloves.svg": { armorType: "gloves", armorLocation: "hands" },
          "armguards.svg": { armorType: "armguards", armorLocation: "arms" },
          "hipguards.svg": { armorType: "hipguards", armorLocation: "hips" },
          "boots.svg": { armorType: "boots", armorLocation: "feet" },
          "legguards.svg": { armorType: "legguards", armorLocation: "legs" },
          "helmet.svg": { armorType: "helmet", armorLocation: "head" },
          "armor-vest.svg": { armorType: "vest", armorLocation: "torso" },
          "shirt.svg": { armorType: "clothing", armorLocation: "torso" },
          "cloak.svg": { armorType: "cloak", armorLocation: "torso" },
          "hipguards.svg": { armorType: "hipguards", armorLocation: "hips" }
        };
        const defaults = iconArmorDefaults[filename];
        if (defaults) Object.assign(updates, { "system.armorType": defaults.armorType, "system.armorLocation": defaults.armorLocation });
      }
      await this.document.update(updates);
      const armorTypeSelect = this.element.querySelector('select[name="system.armorType"]');
      const armorLocationSelect = this.element.querySelector('select[name="system.armorLocation"]');
      if (armorTypeSelect && this.document.system?.armorType) armorTypeSelect.value = this.document.system.armorType;
      if (armorLocationSelect && this.document.system?.armorLocation) armorLocationSelect.value = this.document.system.armorLocation;
      const previewPath = iconPath || this.document.img;
      this.element.querySelectorAll("[data-item-icon-preview]").forEach(image => {
        image.src = previewPath;
      });
      this.element.querySelectorAll("[data-action='selectItemIcon']").forEach(button => {
        const selected = (button.dataset.iconPath || "") === iconPath;
        button.classList.toggle("selected", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
    } catch (error) {
      console.error("HowToBeAHero | Could not update item SVG icon:", error);
      ui.notifications.error(game.i18n.localize("HTBAH.ItemIconSaveFailed"));
      throw error;
    }
  }

  /**
   * Save a selected library SVG to the item's system.icon field.
   * An empty path restores the normal Item image in the inventory.
   */
  async _onSelectItemIcon(event, target) {
    event.preventDefault();
    if (!this.isEditable) {
      ui.notifications.warn(game.i18n.localize("HTBAH.ItemEditPermissionDenied"));
      return;
    }

    const requestedPath = target.dataset.iconPath || "";
    const allowedIcon = requestedPath
      ? this._getAvailableIcons(this.document.type).find(icon => icon.path === requestedPath)
      : null;

    if (requestedPath && !allowedIcon) {
      ui.notifications.warn(game.i18n.localize("HTBAH.ItemIconInvalid"));
      return;
    }

    const iconPath = allowedIcon?.path ?? "";
    await this._saveItemIcon(iconPath);
  }

  /**
   * Handle portrait display or editing
   */
  _onShowPortrait(event, target) {
    const img = this.document.img;
    
    // If editable, open file picker to change the image
    if (this.isEditable) {
      const fp = new foundry.applications.apps.FilePicker.implementation({
        type: "image",
        current: img,
        callback: async (path) => {
          await this.document.update({ img: path });
          if (!this.document.system?.icon) {
            this.element.querySelectorAll("[data-item-icon-preview]").forEach(image => { image.src = path; });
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
   * Handle rollable checkbox changes
   */
  async _onRollableChange(event) {
    // Stop event propagation to prevent bubbling
    event.stopPropagation();
    
    const checkbox = event.target;
    
    // Ensure we're handling the correct checkbox
    if (checkbox.name !== 'system.rollable') {
      console.warn(`HowToBeAHero | Unexpected checkbox triggered rollable handler: ${checkbox.name}`);
      return;
    }
    
    const isRollable = checkbox.checked;
    console.log(`HowToBeAHero | Item rollable changed to: ${isRollable}`);
    
    // Manually show/hide roll elements and update height immediately
    this._toggleRollFields(isRollable);
    this._updateSheetHeight(isRollable);
    
    // Update the document with rollable property and ensure roll object exists
    const updateData = {};
    
    // Explicitly set the rollable boolean value
    updateData["system.rollable"] = Boolean(isRollable);
    
    // If item doesn't have roll data, initialize it
    if (!this.document.system.roll) {
      updateData["system.roll"] = {
        diceNum: 1,
        diceSize: "d10"
      };
      console.log(`HowToBeAHero | Initializing roll data for item ${this.document.name}`);
    }
    
    // Also ensure formula is initialized if missing
    if (!this.document.system.formula) {
      updateData["system.formula"] = "";
    }
    
    try {
      // Always use document.update() for proper persistence across all item types
      console.log(`HowToBeAHero | Updating item rollable property via document.update()`);
      
      await this.document.update(updateData);
      console.log(`HowToBeAHero | Item updated - rollable: ${this.document.system.rollable}`);
    } catch (error) {
      console.error(`HowToBeAHero | Error updating rollable state:`, error);
      // Revert UI changes if update failed
      this._toggleRollFields(!isRollable);
      this._updateSheetHeight(!isRollable);
      checkbox.checked = !isRollable;
    }
  }

  /**
   * Toggle roll fields visibility
   */
  _toggleRollFields(isRollable) {
    const rollFields = this.element.querySelector('.roll-fields');
    const formulaField = this.element.querySelector('.formula-field');
    const rollButton = this.element.querySelector('.roll-button');
    
    if (rollFields) {
      rollFields.style.display = isRollable ? 'block' : 'none';
    }
    if (formulaField) {
      formulaField.style.display = isRollable ? 'block' : 'none';
    }
    if (rollButton) {
      rollButton.style.display = isRollable ? 'block' : 'none';
    }
  }

  /**
   * Update sheet height based on rollable state
   */
  _updateSheetHeight(isRollable) {
    if (isRollable) {
      this.element.classList.add('rollable-expanded');
    } else {
      this.element.classList.remove('rollable-expanded');
    }
  }


  /**
   * Handle item roll actions
   */
  async _onRollItem(event, target) {
    event.preventDefault();
    console.log(`HowToBeAHero | Rolling item: ${this.document.name}`);
    console.log(`HowToBeAHero | Item type: ${this.document.type}`);
    console.log(`HowToBeAHero | Item rollable: ${this.document.system.rollable}`);
    
    // Check if item is rollable
    if (!this.document.system.rollable && this.document.type !== 'ability') {
      console.warn(`HowToBeAHero | Item ${this.document.name} is not rollable - rollable: ${this.document.system.rollable}, type: ${this.document.type}`);
      ui.notifications.warn("This item is not configured as rollable.");
      return;
    }
    
    // Call the item's roll method
    await this.document.roll();
  }
}

const MODULE_ID = "universal-delay-turn";
const SOCKET_NAME = `module.${MODULE_ID}`;
const FLAG_DELAYED = "delayed";

let skippingDelayed = false;
let clearingTargets = false;

const localize = (key) => game.i18n.localize(key);
const getSetting = (key) => game.settings.get(MODULE_ID, key);

Hooks.once("init", () => {
  const actorTypeChoices = getActorTypeChoices();

  game.settings.register(MODULE_ID, "allowPlayers", {
    name: "UDT.Settings.AllowPlayers.Name",
    hint: "UDT.Settings.AllowPlayers.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "gmCanDelayAny", {
    name: "UDT.Settings.GmAny.Name",
    hint: "UDT.Settings.GmAny.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "autoSkipDelayed", {
    name: "UDT.Settings.AutoSkip.Name",
    hint: "UDT.Settings.AutoSkip.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "showButtonsForPlayers", {
    name: "UDT.Settings.ButtonsForPlayers.Name",
    hint: "UDT.Settings.ButtonsForPlayers.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "enableInlineInitiative", {
    name: "UDT.Settings.InlineInitiative.Name",
    hint: "UDT.Settings.InlineInitiative.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "enableDragReorder", {
    name: "UDT.Settings.DragReorder.Name",
    hint: "UDT.Settings.DragReorder.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "allowPlayersEditInitiative", {
    name: "UDT.Settings.AllowPlayersEditInitiative.Name",
    hint: "UDT.Settings.AllowPlayersEditInitiative.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false
  });

  game.settings.register(MODULE_ID, "enableHealthPanel", {
    name: "UDT.Settings.HealthPanel.Name",
    hint: "UDT.Settings.HealthPanel.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "enableHealthRing", {
    name: "UDT.Settings.HealthRing.Name",
    hint: "UDT.Settings.HealthRing.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "allowPlayersEditHp", {
    name: "UDT.Settings.AllowPlayersEditHp.Name",
    hint: "UDT.Settings.AllowPlayersEditHp.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "healthAttribute", {
    name: "UDT.Settings.HealthAttribute.Name",
    hint: "UDT.Settings.HealthAttribute.Hint",
    scope: "world",
    config: true,
    type: String,
    default: ""
  });

  game.settings.register(MODULE_ID, "alwaysShowHpForType", {
    name: "UDT.Settings.AlwaysShowHpForType.Name",
    hint: "UDT.Settings.AlwaysShowHpForType.Hint",
    scope: "world",
    config: true,
    type: String,
    choices: actorTypeChoices,
    default: ""
  });

  game.settings.register(MODULE_ID, "clampHp", {
    name: "UDT.Settings.ClampHp.Name",
    hint: "UDT.Settings.ClampHp.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "clampHpMin", {
    name: "UDT.Settings.ClampHpMin.Name",
    hint: "UDT.Settings.ClampHpMin.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false
  });

  game.settings.register(MODULE_ID, "reflowTiedInitiative", {
    name: "UDT.Settings.ReflowTiedInitiative.Name",
    hint: "UDT.Settings.ReflowTiedInitiative.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false
  });

  game.settings.register(MODULE_ID, "clearTargetsOnTurnChange", {
    name: "UDT.Settings.ClearTargets.Name",
    hint: "UDT.Settings.ClearTargets.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false
  });

  game.settings.register(MODULE_ID, "hideNonAllyInitiative", {
    name: "UDT.Settings.HideNonAllyInitiative.Name",
    hint: "UDT.Settings.HideNonAllyInitiative.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false
  });
});

Hooks.once("ready", () => {
  game.socket.on(SOCKET_NAME, onSocketMessage);
});

Hooks.on("renderCombatTracker", (_app, html) => {
  injectCombatTrackerControls(html);
});

Hooks.on("updateCombat", (combat, changed) => {
  if (!foundry.utils.hasProperty(changed, "turn") && !foundry.utils.hasProperty(changed, "round")) return;

  if (game.user.isGM && getSetting("clearTargetsOnTurnChange")) {
    window.setTimeout(() => requestClearTargetsForAll(), 40);
  }

  if (!game.user.isGM) return;
  if (!getSetting("autoSkipDelayed")) return;
  window.setTimeout(() => skipDelayedCombatant(combat), 80);
});

Hooks.on("deleteCombat", () => {
  if (game.user.isGM && getSetting("clearTargetsOnTurnChange")) requestClearTargetsForAll();
  ui.combat?.render(false);
});

Hooks.on("updateActor", (actor) => {
  const combat = game.combat;
  if (!combat) return;
  if (combat.combatants.some((combatant) => combatant.actor?.id === actor.id)) ui.combat?.render(false);
});

Hooks.on("updateToken", (token) => {
  const combat = game.combat;
  if (!combat) return;
  if (combat.combatants.some((combatant) => combatant.token?.id === token.id || combatant.tokenId === token.id)) ui.combat?.render(false);
});

function injectCombatTrackerControls(html) {
  const combat = game.combat;
  if (!combat) return;
  if (!game.user.isGM && !getSetting("showButtonsForPlayers")) return;

  const rows = html.find(".combatant[data-combatant-id]");
  for (const rowElement of rows) {
    const row = $(rowElement);
    const combatantId = row.data("combatantId") || row.attr("data-combatant-id");
    const combatant = combat.combatants.get(combatantId);
    if (!combatant) continue;

    const delayed = isDelayed(combatant);
    row.toggleClass("udt-delayed", delayed);
    row.addClass("udt-enhanced-combatant");

    const rightPanel = ensureRightPanel(row);
    rightPanel.empty();

    updateHealthRing(row, combatant);

    if (getSetting("enableHealthPanel")) {
      const hp = resolveHpData(combatant);
      hideNativeHpResource(row, hp);
      hideNativeSystemHpMax(row, hp);
      addHealthPanel(rightPanel, combat, combatant, hp);
    }

    if (canDisplayDelayButton(combat, combatant)) addDelayButton(rightPanel, combat, combatant, delayed);
    else if (delayed) addDelayedBadge(rightPanel);

    if (getSetting("enableInlineInitiative") && shouldShowInitiativeToUser(combatant)) {
      addInitiativeEditor(rightPanel, combat, combatant);
      row.addClass("udt-hide-native-initiative");
    } else if (getSetting("hideNonAllyInitiative") && !game.user.isGM && !isFriendlyOrOwned(combatant)) {
      row.addClass("udt-hide-native-initiative");
    }

    if (getSetting("enableDragReorder")) bindDropTarget(row, combat, combatant);
    if (getSetting("enableDragReorder") && canChangeInitiative(game.user, combatant)) makeRowDraggable(row, combat, combatant);

    reserveRightPanelSpace(row, rightPanel);

    // Row height is controlled by CSS so the tracker keeps a consistent, readable combatant entry size.
  }
}

function ensureRightPanel(row) {
  let panel = row.find(":scope > .udt-right-panel").first();
  if (!panel.length) {
    panel = $(`<div class="udt-right-panel" aria-label="${localize("UDT.Aria.Tools")}"></div>`);
    row.append(panel);
  }
  return panel;
}

function reserveRightPanelSpace(row, panel) {
  window.requestAnimationFrame(() => {
    const width = Math.ceil(panel[0]?.getBoundingClientRect?.().width || 68);
    row[0]?.style?.setProperty("--udt-right-panel-width", `${Math.max(width, 68)}px`);
  });
}

function addDelayButton(panel, combat, combatant, delayed) {
  const label = delayed ? localize("UDT.Button.Return") : localize("UDT.Button.Delay");
  const delayedClass = delayed ? " udt-is-delayed" : "";
  const iconHtml = delayed
    ? `<i class="fas fa-hourglass-half udt-hourglass-icon"></i><i class="fas fa-play udt-return-icon"></i>`
    : `<i class="fas fa-hourglass-half udt-hourglass-icon"></i>`;
  const button = $(`
    <a class="combatant-control udt-delay-control udt-no-row-drag${delayedClass}" title="${label}" aria-label="${label}">
      ${iconHtml}
    </a>
  `);

  button.on("click", async (event) => {
    event.preventDefault();
    event.stopPropagation();
    await requestDelayToggle(combat.id, combatant.id);
  });

  panel.append(button);
}

function addDelayedBadge(panel) {
  const label = localize("UDT.Button.Delayed");
  const badge = $(`<span class="udt-delay-badge udt-no-row-drag" title="${label}" aria-label="${label}"><i class="fas fa-hourglass-half udt-hourglass-icon"></i></span>`);
  panel.append(badge);
}

function addHealthPanel(panel, combat, combatant, hp = null) {
  hp = hp ?? resolveHpData(combatant);
  if (!hp || !canSeeHp(combatant, hp)) return;

  const canEdit = canEditHp(game.user, combatant);
  const label = localize("UDT.HP.Label");
  const title = hp.max !== null ? `${label}: ${hp.value} / ${hp.max}` : `${label}: ${hp.value}`;

  const wrapper = $(`<div class="udt-hp-panel udt-no-row-drag" title="${title}"></div>`);
  wrapper.append(`<span class="udt-hp-label">${label}</span>`);

  if (canEdit) {
    const input = $(`<input class="udt-hp-input udt-no-row-drag" type="text" inputmode="decimal" aria-label="${localize("UDT.HP.Edit")}">`);
    input.val(formatHp(hp.value));
    input.on("mousedown click dragstart drop", (event) => event.stopPropagation());
    input.on("focus", () => input.trigger("select"));
    input.on("keydown", async (event) => {
      event.stopPropagation();
      if (event.key === "Enter") {
        event.preventDefault();
        input.blur();
      }
      if (event.key === "Escape") {
        event.preventDefault();
        input.val(formatHp(hp.value));
        input.blur();
      }
    });
    input.on("change blur", async () => {
      const raw = String(input.val() ?? "").trim();
      if (!raw) {
        input.val(formatHp(hp.value));
        return;
      }
      await requestSetHp(combat.id, combatant.id, raw);
    });
    wrapper.append(input);
  } else {
    wrapper.append(`<span class="udt-hp-value">${formatHp(hp.value)}</span>`);
  }

  if (hp.max !== null && hp.max !== undefined && Number.isFinite(Number(hp.max))) {
    wrapper.append(`<span class="udt-hp-max">${formatHp(hp.max)}</span>`);
  }

  panel.append(wrapper);
}

function hideNativeHpResource(row, hp = null) {
  const resources = findNativeHpResources(row, hp);
  if (!resources.length) return false;

  resources.addClass("udt-native-hp-resource udt-native-hp-hidden");
  return true;
}

function hideNativeSystemHpMax(row, hp = null) {
  hp = hp ?? resolveHpDataByCombatantRow(row);
  if (!hp || hp.max === null || hp.max === undefined || !Number.isFinite(Number(hp.max))) return false;

  const maxText = normalizeComparableText(formatHp(hp.max));
  if (!maxText) return false;

  let changed = false;
  const root = row[0];
  if (!root) return false;

  // Hide standalone elements that contain only the native maximum HP value.
  row.find("span, div, small, strong, em, label").each((_, element) => {
    const candidate = $(element);
    if (isExcludedNativeHpHideTarget(candidate)) return;
    if (candidate.find("input, button, a, img, i, svg, .udt-right-panel").length) return;

    const text = normalizeComparableText(candidate.text());
    if (text === maxText || text === `/${maxText}`) {
      candidate.addClass("udt-native-hp-hidden");
      changed = true;
    }
  });

  // Some systems render the maximum HP as a bare text node, not an element.
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      const parentElement = $(parent);
      if (isExcludedNativeHpHideTarget(parentElement)) return NodeFilter.FILTER_REJECT;
      const text = normalizeComparableText(node.nodeValue);
      if (text === maxText || text === `/${maxText}`) return NodeFilter.FILTER_ACCEPT;
      return NodeFilter.FILTER_REJECT;
    }
  });

  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);

  for (const node of nodes) {
    const span = document.createElement("span");
    span.className = "udt-native-hp-hidden";
    span.dataset.udtHiddenNativeHpMax = "true";
    span.textContent = node.nodeValue;
    node.parentNode?.replaceChild(span, node);
    changed = true;
  }

  return changed;
}

function resolveHpDataByCombatantRow(row) {
  const combat = game.combat;
  if (!combat) return null;
  const combatantId = row.data("combatantId") || row.attr("data-combatant-id");
  const combatant = combat.combatants.get(combatantId);
  return combatant ? resolveHpData(combatant) : null;
}

function normalizeComparableText(value) {
  return String(value ?? "")
    .replace(/\s+/g, "")
    .replace(/[,，]/g, ".")
    .trim();
}

function isExcludedNativeHpHideTarget(element) {
  return element.closest([
    ".udt-right-panel",
    ".udt-native-hp-hidden",
    ".udt-image-wrapper",
    ".token-image",
    ".token-initiative",
    ".initiative",
    ".combatant-controls",
    ".combatant-control",
    ".token-effects",
    ".effects",
    ".status-effects",
    "img",
    "button",
    "a",
    "input",
    "textarea",
    "select"
  ].join(",")).length > 0;
}

function enhanceNativeHpResource(row, combat, combatant, hp = null) {
  hp = hp ?? resolveHpData(combatant);
  if (!hp || !canSeeHp(combatant, hp)) return false;

  const resource = findNativeHpResource(row);
  if (!resource.length) return false;

  resource.addClass("udt-native-hp-resource");
  resource.attr("title", hp.max !== null && hp.max !== undefined && Number.isFinite(Number(hp.max))
    ? `${localize("UDT.HP.Label")}: ${formatHp(hp.value)} / ${formatHp(hp.max)}`
    : `${localize("UDT.HP.Label")}: ${formatHp(hp.value)}`);

  const input = resource.find("input").first();
  if (!input.length) return true;

  input.addClass("udt-native-hp-input udt-no-row-drag");
  input.attr("inputmode", "decimal");
  input.attr("aria-label", localize("UDT.HP.Edit"));

  const canEdit = canEditHp(game.user, combatant);
  input.prop("disabled", !canEdit);

  input.off(".udtHp");
  input.on("mousedown.udtHp click.udtHp dragstart.udtHp drop.udtHp", (event) => event.stopPropagation());

  if (!canEdit) return true;

  input.on("focus.udtHp", () => input.trigger("select"));
  input.on("keydown.udtHp", async (event) => {
    event.stopPropagation();
    if (event.key === "Enter") {
      event.preventDefault();
      input.blur();
    }
    if (event.key === "Escape") {
      event.preventDefault();
      input.val(formatHp(hp.value));
      input.blur();
    }
  });
  input.on("change.udtHp blur.udtHp", async () => {
    const raw = String(input.val() ?? "").trim();
    if (!raw) {
      input.val(formatHp(hp.value));
      return;
    }
    await requestSetHp(combat.id, combatant.id, raw);
  });

  return true;
}

function findNativeHpResource(row) {
  return findNativeHpResources(row).first();
}

function findNativeHpResources(row, hp = null) {
  const resources = row.find(".token-resource, .combatant-resource, .resource, .bar, .hp, [class*='hp'], [class*='health'], [class*='resource']");
  if (!resources.length) return $();

  const hpLabel = localize("UDT.HP.Label").toLowerCase();
  const hpData = hp ?? resolveHpDataByCombatantRow(row);
  const hpValue = hpData ? normalizeComparableText(formatHp(hpData.value)) : "";
  const hpMax = hpData?.max !== null && hpData?.max !== undefined && Number.isFinite(Number(hpData.max))
    ? normalizeComparableText(formatHp(hpData.max))
    : "";

  const matches = [];

  for (const element of resources) {
    const candidate = $(element);
    if (candidate.closest(".udt-right-panel").length) continue;
    if (candidate.closest(".token-name, .token-initiative, .combatant-controls, .token-effects, .effects, .status-effects").length) continue;

    const text = candidate.text().trim().toLowerCase();
    const compact = normalizeComparableText(text);
    const hasInput = candidate.find("input").length > 0;
    const looksLikeHp = text.includes(hpLabel) || text.includes("hp") || text.includes("хп") || text.includes("health") || text.includes("здоров");
    const containsHpNumbers = Boolean((hpValue && compact.includes(hpValue)) || (hpMax && compact.includes(hpMax)));

    if (looksLikeHp || hasInput || containsHpNumbers) matches.push(element);
  }

  return matches.length ? $(matches) : $();
}

function updateHealthRing(row, combatant) {
  row.find(".udt-health-ring").remove();
  if (!getSetting("enableHealthRing")) return;

  const hp = resolveHpData(combatant);
  if (!hp || !canSeeHp(combatant, hp)) return;
  if (!Number.isFinite(Number(hp.value)) || !Number.isFinite(Number(hp.max)) || Number(hp.max) <= 0) return;

  const percent = Math.max(0, Math.min(1, Number(hp.value) / Number(hp.max)));
  const color = getHpColor(percent);
  const label = `${localize("UDT.HP.Label")}: ${formatHp(hp.value)} / ${formatHp(hp.max)}`;

  let image = row.find(".token-image").first();
  if (!image.length) image = row.find("img").first();
  if (!image.length) return;

  const rect = image[0]?.getBoundingClientRect?.();
  const measuredWidth = Math.round(rect?.width || image.width() || 36);
  const measuredHeight = Math.round(rect?.height || image.height() || measuredWidth || 36);

  const parent = image.parent();
  if (!parent.hasClass("udt-image-wrapper") && !parent.hasClass("ce-image-wrapper")) {
    image.wrap(`<div class="udt-image-wrapper"></div>`);
  }

  const wrapper = image.parent();
  wrapper.addClass("udt-image-wrapper");
  wrapper[0]?.style?.setProperty("--udt-image-width", `${measuredWidth}px`);
  wrapper[0]?.style?.setProperty("--udt-image-height", `${measuredHeight}px`);
  wrapper.append(`<span class="udt-health-ring" title="${label}" aria-label="${label}" style="--udt-hp-percent: ${percent * 100}%; --udt-hp-color: ${color};"></span>`);
}

function addInitiativeEditor(panel, combat, combatant) {
  const value = combatant.initiative;
  const display = value === null || value === undefined ? "—" : formatInitiative(value);
  const canEdit = canChangeInitiative(game.user, combatant);
  const label = localize("UDT.Button.EditInitiative");

  const editor = $(`<span class="udt-panel-initiative-editor udt-no-row-drag" title="${label}" aria-label="${label}">${display}</span>`);
  if (canEdit) bindTextInitiativeEditor(editor, combat, combatant);
  else editor.addClass("udt-readonly");
  panel.append(editor);
}

function bindTextInitiativeEditor(editor, combat, combatant) {
  editor.attr("contenteditable", "true");
  editor.attr("spellcheck", "false");
  editor.attr("role", "textbox");

  editor.on("mousedown click dragstart drop", (event) => event.stopPropagation());

  editor.on("focus", function () {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(this);
    selection.removeAllRanges();
    selection.addRange(range);
  });

  editor.on("keydown", async (event) => {
    event.stopPropagation();
    if (event.key === "Enter") {
      event.preventDefault();
      editor.blur();
    }
    if (event.key === "Escape") {
      event.preventDefault();
      editor.text(formatInitiative(combatant.initiative));
      editor.blur();
    }
  });

  editor.on("blur", async () => {
    const parsed = parseInitiativeValue(editor.text());
    await commitInitiativeEdit(editor, combat, combatant, parsed, (value) => editor.text(formatInitiative(value)));
  });
}

async function commitInitiativeEdit(editor, combat, combatant, parsed, resetValue) {
  if (parsed === null) {
    resetValue(combatant.initiative);
    return ui.notifications.warn(localize("UDT.Notify.BadInitiative"));
  }

  const oldValue = Number(combatant.initiative ?? 0);
  if (Number.isFinite(oldValue) && Math.abs(parsed - oldValue) < 0.0001) {
    resetValue(combatant.initiative);
    return;
  }

  resetValue(parsed);
  await requestSetInitiative(combat.id, combatant.id, parsed);
}

function makeRowDraggable(row, combat, combatant) {
  if (row.data("udtRowDragBound")) return;
  row.data("udtRowDragBound", true);
  row.addClass("udt-row-draggable");
  row.attr("draggable", "true");

  row.on("dragstart", (event) => {
    if (shouldIgnoreRowDrag(event.target)) {
      event.preventDefault();
      return;
    }

    const originalEvent = event.originalEvent;
    if (!originalEvent?.dataTransfer) return;

    const payload = {
      module: MODULE_ID,
      combatId: combat.id,
      combatantId: combatant.id,
      userId: game.user.id
    };

    originalEvent.dataTransfer.effectAllowed = "move";
    originalEvent.dataTransfer.setData("text/plain", JSON.stringify(payload));
    originalEvent.dataTransfer.setData("application/json", JSON.stringify(payload));

    const image = row.find(".token-image, img").first()[0];
    if (image && originalEvent.dataTransfer.setDragImage) originalEvent.dataTransfer.setDragImage(image, 24, 24);

    row.addClass("udt-dragging");
  });

  row.on("dragend", () => clearDropClasses());
}

function shouldIgnoreRowDrag(target) {
  const element = $(target);
  return Boolean(element.closest(".udt-no-row-drag, .udt-delay-control, .udt-panel-initiative-editor, .udt-hp-input, .combatant-control, input, textarea, select, button, a").length);
}

function bindDropTarget(row, combat, targetCombatant) {
  if (row.data("udtDropBound")) return;
  row.data("udtDropBound", true);

  row.on("dragover", (event) => {
    const dragPayload = getDragPayload(event.originalEvent);
    if (!dragPayload || dragPayload.module !== MODULE_ID) return;
    if (dragPayload.combatId !== combat.id) return;
    if (dragPayload.combatantId === targetCombatant.id) return;

    event.preventDefault();
    event.stopPropagation();
    event.originalEvent.dataTransfer.dropEffect = "move";

    const position = getDropPosition(event.originalEvent, row[0]);
    row.toggleClass("udt-drop-before", position === "before");
    row.toggleClass("udt-drop-after", position === "after");
  });

  row.on("dragleave", () => row.removeClass("udt-drop-before udt-drop-after"));

  row.on("drop", async (event) => {
    const dragPayload = getDragPayload(event.originalEvent);
    if (!dragPayload || dragPayload.module !== MODULE_ID) return;
    if (dragPayload.combatId !== combat.id) return;
    if (dragPayload.combatantId === targetCombatant.id) return;

    event.preventDefault();
    event.stopPropagation();
    const position = getDropPosition(event.originalEvent, row[0]);
    clearDropClasses();

    await requestReorderCombatant(combat.id, dragPayload.combatantId, targetCombatant.id, position);
  });
}

function getDragPayload(event) {
  try {
    const raw = event?.dataTransfer?.getData("application/json") || event?.dataTransfer?.getData("text/plain");
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (_error) {
    return null;
  }
}

function getDropPosition(event, element) {
  const rect = element.getBoundingClientRect();
  const y = event.clientY - rect.top;
  return y < rect.height / 2 ? "before" : "after";
}

function clearDropClasses() {
  $(document).find(".udt-dragging, .udt-drop-before, .udt-drop-after")
    .removeClass("udt-dragging udt-drop-before udt-drop-after");
}

function canDisplayDelayButton(combat, combatant) {
  if (game.user.isGM) {
    if (getSetting("gmCanDelayAny")) return true;
    return combat.combatant?.id === combatant.id || isDelayed(combatant);
  }

  if (!getSetting("allowPlayers")) return false;
  if (!getSetting("showButtonsForPlayers")) return false;
  if (!userControlsCombatant(game.user, combatant)) return false;
  return combat.combatant?.id === combatant.id || isDelayed(combatant);
}

function canChangeInitiative(user, combatant) {
  if (!user || !combatant) return false;
  if (user.isGM) return true;
  if (!getSetting("allowPlayers")) return false;
  if (!getSetting("allowPlayersEditInitiative")) return false;
  return userControlsCombatant(user, combatant);
}

function canEditHp(user, combatant) {
  if (!user || !combatant) return false;
  if (user.isGM) return true;
  if (!getSetting("allowPlayers")) return false;
  if (!getSetting("allowPlayersEditHp")) return false;
  return userControlsCombatant(user, combatant);
}

function canRequesterChangeInitiative(requester, combatant) {
  if (!requester || !combatant) return false;
  if (requester.isGM) return true;
  if (!getSetting("allowPlayers")) return false;
  if (!getSetting("allowPlayersEditInitiative")) return false;
  return userControlsCombatant(requester, combatant);
}

function canRequesterEditHp(requester, combatant) {
  if (!requester || !combatant) return false;
  if (requester.isGM) return true;
  if (!getSetting("allowPlayers")) return false;
  if (!getSetting("allowPlayersEditHp")) return false;
  return userControlsCombatant(requester, combatant);
}

function shouldShowInitiativeToUser(combatant) {
  if (game.user.isGM) return true;
  if (!getSetting("hideNonAllyInitiative")) return true;
  return isFriendlyOrOwned(combatant);
}

function isFriendlyOrOwned(combatant) {
  if (userControlsCombatant(game.user, combatant)) return true;
  const disposition = Number(combatant?.token?.disposition ?? combatant?.token?.object?.document?.disposition ?? 0);
  return disposition >= 1;
}

async function requestDelayToggle(combatId, combatantId) {
  const combat = game.combats.get(combatId) ?? game.combat;
  const combatant = combat?.combatants.get(combatantId);
  if (!combat || !combatant) return ui.notifications.warn(localize("UDT.Notify.NoCombatant"));

  const action = isDelayed(combatant) ? "return" : "delay";

  if (game.user.isGM) {
    await executeSocketAction({ action, combatId, combatantId, userId: game.user.id });
    return;
  }

  if (!activeGM()) return ui.notifications.warn(localize("UDT.Notify.NoGM"));

  game.socket.emit(SOCKET_NAME, {
    type: "request",
    action,
    combatId,
    combatantId,
    userId: game.user.id
  });
  ui.notifications.info(localize("UDT.Notify.RequestSent"));
}

async function requestSetInitiative(combatId, combatantId, initiative) {
  if (game.user.isGM) {
    await executeSocketAction({ action: "setInitiative", combatId, combatantId, initiative, userId: game.user.id });
    return;
  }

  if (!activeGM()) return ui.notifications.warn(localize("UDT.Notify.NoGM"));

  game.socket.emit(SOCKET_NAME, {
    type: "request",
    action: "setInitiative",
    combatId,
    combatantId,
    initiative,
    userId: game.user.id
  });
  ui.notifications.info(localize("UDT.Notify.RequestSent"));
}

async function requestSetHp(combatId, combatantId, rawValue) {
  if (game.user.isGM) {
    await executeSocketAction({ action: "setHp", combatId, combatantId, rawValue, userId: game.user.id });
    return;
  }

  if (!activeGM()) return ui.notifications.warn(localize("UDT.Notify.NoGM"));

  game.socket.emit(SOCKET_NAME, {
    type: "request",
    action: "setHp",
    combatId,
    combatantId,
    rawValue,
    userId: game.user.id
  });
}

async function requestReorderCombatant(combatId, combatantId, targetCombatantId, position) {
  if (game.user.isGM) {
    await executeSocketAction({ action: "reorder", combatId, combatantId, targetCombatantId, position, userId: game.user.id });
    return;
  }

  if (!activeGM()) return ui.notifications.warn(localize("UDT.Notify.NoGM"));

  game.socket.emit(SOCKET_NAME, {
    type: "request",
    action: "reorder",
    combatId,
    combatantId,
    targetCombatantId,
    position,
    userId: game.user.id
  });
  ui.notifications.info(localize("UDT.Notify.RequestSent"));
}

async function onSocketMessage(payload) {
  if (!payload) return;

  if (payload.type === "clearTargets") {
    clearLocalTargets();
    return;
  }

  if (payload.type !== "request") return;

  if (payload.action === "notify") {
    if (payload.userId !== game.user.id) return;
    const method = payload.level || "info";
    ui.notifications[method]?.(payload.message);
    return;
  }

  if (!game.user.isGM) return;
  if (activeGM()?.id !== game.user.id) return;

  try {
    await executeSocketAction(payload);
  } catch (error) {
    console.error(`${MODULE_ID} |`, error);
    notifyRequester(payload.userId, "error", error.message || String(error));
  }
}

async function executeSocketAction(payload) {
  const combat = game.combats.get(payload.combatId) ?? game.combat;
  if (!combat) return notifyRequester(payload.userId, "warn", localize("UDT.Notify.NoCombat"));

  const combatant = combat.combatants.get(payload.combatantId);
  if (!combatant) return notifyRequester(payload.userId, "warn", localize("UDT.Notify.NoCombatant"));

  const requester = game.users.get(payload.userId) ?? game.user;
  const gmOverride = requester.isGM && getSetting("gmCanDelayAny");

  if (payload.action === "delay") return delayCombatant(combat, combatant, requester, gmOverride);
  if (payload.action === "return") return returnCombatant(combat, combatant, requester, gmOverride);
  if (payload.action === "setInitiative") return setInitiativeForCombatant(combat, combatant, requester, payload.initiative);
  if (payload.action === "setHp") return setHpForCombatant(combat, combatant, requester, payload.rawValue);
  if (payload.action === "reorder") return reorderCombatant(combat, combatant, requester, payload.targetCombatantId, payload.position);
}

async function delayCombatant(combat, combatant, requester, gmOverride = false) {
  if (!gmOverride && !userControlsCombatant(requester, combatant)) {
    return notifyRequester(requester.id, "warn", localize("UDT.Notify.NoPermission"));
  }

  if (!gmOverride && combat.combatant?.id !== combatant.id) {
    return notifyRequester(requester.id, "warn", localize("UDT.Notify.NotYourTurn"));
  }

  await combatant.setFlag(MODULE_ID, FLAG_DELAYED, {
    userId: requester.id,
    round: combat.round,
    turn: combat.turn,
    initiative: combatant.initiative,
    delayedAt: Date.now()
  });

  ui.combat?.render(false);
  notifyRequester(requester.id, "info", localize("UDT.Notify.Delayed"));

  if (combat.combatant?.id === combatant.id) await combat.nextTurn();
}

async function returnCombatant(combat, combatant, requester, gmOverride = false) {
  if (!isDelayed(combatant)) return notifyRequester(requester.id, "warn", localize("UDT.Notify.NotDelayed"));
  if (!gmOverride && !userControlsCombatant(requester, combatant)) return notifyRequester(requester.id, "warn", localize("UDT.Notify.NoPermission"));

  const newInitiative = getInitiativeAfterCurrent(combat, combatant);
  await combatant.unsetFlag(MODULE_ID, FLAG_DELAYED);
  await combat.setInitiative(combatant.id, newInitiative);
  ui.combat?.render(false);
  notifyRequester(requester.id, "info", localize("UDT.Notify.Returned"));
}

async function setInitiativeForCombatant(combat, combatant, requester, initiative) {
  const value = Number(initiative);
  if (!Number.isFinite(value)) return notifyRequester(requester.id, "warn", localize("UDT.Notify.BadInitiative"));

  if (!canRequesterChangeInitiative(requester, combatant)) return notifyRequester(requester.id, "warn", localize("UDT.Notify.NoPermission"));

  await combat.setInitiative(combatant.id, roundInitiative(value));
  ui.combat?.render(false);
  notifyRequester(requester.id, "info", localize("UDT.Notify.InitiativeChanged"));
}

async function setHpForCombatant(combat, combatant, requester, rawValue) {
  if (!canRequesterEditHp(requester, combatant)) return notifyRequester(requester.id, "warn", localize("UDT.Notify.NoPermission"));

  const hp = resolveHpData(combatant);
  if (!hp?.updatePath || !hp.actor) return notifyRequester(requester.id, "warn", localize("UDT.Notify.NoHpPath"));

  const parsed = parseHpInput(rawValue, hp.value, hp.max);
  if (parsed === null) return notifyRequester(requester.id, "warn", localize("UDT.Notify.BadHp"));

  await hp.actor.update({ [hp.updatePath]: parsed });
  ui.combat?.render(false);
}

async function reorderCombatant(combat, combatant, requester, targetCombatantId, position) {
  if (!canRequesterChangeInitiative(requester, combatant)) return notifyRequester(requester.id, "warn", localize("UDT.Notify.NoPermission"));

  const target = combat.combatants.get(targetCombatantId);
  if (!target) return notifyRequester(requester.id, "warn", localize("UDT.Notify.NoCombatant"));

  if (getSetting("reflowTiedInitiative")) {
    const reflowed = await reflowCombatantOrder(combat, combatant.id, target.id, position);
    if (reflowed) {
      ui.combat?.render(false);
      return notifyRequester(requester.id, "info", localize("UDT.Notify.Reordered"));
    }
  }

  const newInitiative = getInitiativeForDrop(combat, combatant.id, target.id, position);
  await combat.setInitiative(combatant.id, newInitiative);
  ui.combat?.render(false);
  notifyRequester(requester.id, "info", localize("UDT.Notify.Reordered"));
}

async function reflowCombatantOrder(combat, draggedId, targetId, position = "after") {
  const ordered = (combat.turns?.length ? [...combat.turns] : Array.from(combat.combatants.values()))
    .filter((combatant) => combatant.id !== draggedId);

  const dragged = combat.combatants.get(draggedId);
  if (!dragged) return false;

  const targetIndex = ordered.findIndex((combatant) => combatant.id === targetId);
  if (targetIndex < 0) return false;

  const insertIndex = position === "before" ? targetIndex : targetIndex + 1;
  const above = ordered[insertIndex - 1];
  const below = ordered[insertIndex];
  const aboveValue = above ? numericInitiative(above, null) : null;
  const belowValue = below ? numericInitiative(below, null) : null;

  if (!(Number.isFinite(aboveValue) && Number.isFinite(belowValue) && Math.abs(aboveValue - belowValue) < 0.0001)) return false;

  ordered.splice(insertIndex, 0, dragged);
  const top = Math.max(...ordered.map((combatant) => numericInitiative(combatant, 0)), ordered.length) + ordered.length;
  const updates = ordered.map((combatant, index) => ({
    _id: combatant.id,
    initiative: roundInitiative(top - index)
  }));

  await combat.updateEmbeddedDocuments("Combatant", updates, {});
  return true;
}

async function skipDelayedCombatant(combat) {
  if (skippingDelayed) return;
  if (!combat?.started) return;

  const current = combat.combatant;
  if (!current || !isDelayed(current)) return;

  const available = combat.turns.filter((combatant) => !isDelayed(combatant));
  if (!available.length) {
    ui.notifications.warn(localize("UDT.Notify.AllDelayed"));
    return;
  }

  skippingDelayed = true;
  try {
    await combat.nextTurn();
  } finally {
    skippingDelayed = false;
  }
}

function requestClearTargetsForAll() {
  if (clearingTargets) return;
  clearingTargets = true;
  try {
    clearLocalTargets();
    game.socket.emit(SOCKET_NAME, { type: "clearTargets" });
  } finally {
    window.setTimeout(() => { clearingTargets = false; }, 100);
  }
}

function clearLocalTargets() {
  try {
    game.user?.updateTokenTargets?.([]);
    game.user?.targets?.clear?.();
    canvas.tokens?.setTargets?.([]);
    ui.controls?.initialize?.();
  } catch (error) {
    console.warn(`${MODULE_ID} | Could not clear targets`, error);
  }
}

function getInitiativeAfterCurrent(combat, returningCombatant) {
  const turns = combat.turns ?? [];
  const current = combat.combatant;
  const currentInitiative = Number(current?.initiative ?? 0);
  const currentIndex = Number.isInteger(combat.turn) ? combat.turn : turns.findIndex((combatant) => combatant.id === current?.id);

  const following = turns
    .slice(Math.max(currentIndex + 1, 0))
    .find((combatant) => combatant.id !== returningCombatant.id && !isDelayed(combatant));

  if (!following) return roundInitiative(currentInitiative - 1);

  const nextInitiative = Number(following.initiative ?? currentInitiative - 1);
  if (currentInitiative > nextInitiative) return roundInitiative((currentInitiative + nextInitiative) / 2);
  return roundInitiative(currentInitiative - 0.001);
}

function getInitiativeForDrop(combat, draggedId, targetId, position = "after") {
  const ordered = (combat.turns?.length ? combat.turns : Array.from(combat.combatants.values()))
    .filter((combatant) => combatant.id !== draggedId);

  const targetIndex = ordered.findIndex((combatant) => combatant.id === targetId);
  if (targetIndex < 0) return 0;

  const insertIndex = position === "before" ? targetIndex : targetIndex + 1;
  const above = ordered[insertIndex - 1];
  const below = ordered[insertIndex];

  if (!above && !below) return 0;
  if (!above) return roundInitiative(numericInitiative(below, 0) + 1);
  if (!below) return roundInitiative(numericInitiative(above, 0) - 1);

  const aboveValue = numericInitiative(above, 0);
  const belowValue = numericInitiative(below, aboveValue - 1);

  if (aboveValue > belowValue) return roundInitiative((aboveValue + belowValue) / 2);
  return roundInitiative(aboveValue - 0.001);
}

function resolveHpData(combatant) {
  const actor = combatant?.actor ?? combatant?.token?.actor;
  const token = combatant?.token;
  if (!actor) return null;

  const configured = String(getSetting("healthAttribute") || "").trim();
  const attr = configured || token?.bar1?.attribute || "attributes.hp";

  const barData = getTokenBarData(token, attr);
  if (barData) {
    return {
      actor,
      attr,
      updatePath: buildHpUpdatePath(attr),
      value: Number(barData.value),
      max: Number(barData.max)
    };
  }

  const candidateAttrs = Array.from(new Set([attr, "attributes.hp", "hp", "health", "resources.hp"])).filter(Boolean);
  for (const candidate of candidateAttrs) {
    const data = foundry.utils.getProperty(actor.system, candidate);
    if (!data || typeof data !== "object") continue;
    const value = data.value ?? data.current ?? data.hp;
    const max = data.max ?? data.maximum;
    if (Number.isFinite(Number(value))) {
      return {
        actor,
        attr: candidate,
        updatePath: buildHpUpdatePath(candidate, data.value !== undefined ? "value" : data.current !== undefined ? "current" : "hp"),
        value: Number(value),
        max: Number.isFinite(Number(max)) ? Number(max) : null
      };
    }
  }

  return null;
}

function getTokenBarData(token, attr) {
  if (!token) return null;

  if (game.modules.get("barbrawl")?.active) {
    const barData = window.BarBrawlApi?.getBar?.(token, "bar1");
    const actual = barData && window.BarBrawlApi?.getActualBarValue?.(token, barData);
    if (actual && Number.isFinite(Number(actual.value))) {
      return { value: Number(actual.value), max: Number(actual.max) };
    }
  }

  try {
    const resource = token.getBarAttribute?.(null, { alternative: attr });
    if (resource && resource.type === "bar" && Number.isFinite(Number(resource.value))) {
      return { value: Number(resource.value), max: Number(resource.max) };
    }
  } catch (error) {
    console.warn(`${MODULE_ID} | getBarAttribute failed`, error);
  }

  return null;
}

function buildHpUpdatePath(attr, valueKey = "value") {
  if (!attr) return null;
  const cleaned = String(attr).replace(/^system\./, "");
  return `system.${cleaned}.${valueKey}`;
}

function canSeeHp(combatant, hp) {
  if (!hp) return false;
  if (game.user.isGM) return true;

  const alwaysType = String(getSetting("alwaysShowHpForType") || "");
  if (alwaysType && combatant.actor?.type === alwaysType) return true;

  if (userControlsCombatant(game.user, combatant)) return true;

  const token = combatant?.token;
  const displayModeEntry = Object.entries(CONST.TOKEN_DISPLAY_MODES ?? {}).find(([, value]) => value === token?.displayBars);
  const displayMode = displayModeEntry?.[0] ?? "";

  if (displayMode.includes("OWNER")) return false;
  if (displayMode === "NONE") return false;
  return Boolean(displayMode);
}

function parseHpInput(rawValue, current, max) {
  const raw = String(rawValue ?? "").trim().replace(",", ".");
  if (!raw) return null;

  const currentValue = Number(current ?? 0);
  const isRelative = /^[+-]/.test(raw);
  const number = Number(raw);
  if (!Number.isFinite(number)) return null;

  let result = isRelative ? currentValue + number : number;
  if (getSetting("clampHp") && Number.isFinite(Number(max))) {
    result = Math.min(Number(max), result);
  }
  if (getSetting("clampHpMin")) {
    result = Math.max(0, result);
  }
  return Math.round(result * 100) / 100;
}

function getHpColor(percent) {
  if (percent > 0.8) return "#41c179";
  if (percent > 0.6) return "#f7d601";
  if (percent > 0.3) return "#f78c01";
  return "#ca0000";
}

function numericInitiative(combatant, fallback = 0) {
  const value = Number(combatant?.initiative);
  return Number.isFinite(value) ? value : fallback;
}

function formatInitiative(value) {
  if (value === null || value === undefined || value === "") return "";
  const number = Number(value);
  if (!Number.isFinite(number)) return "";
  return Number.isInteger(number) ? String(number) : String(roundInitiative(number));
}

function parseInitiativeValue(value) {
  const normalized = String(value ?? "").trim().replace(",", ".");
  if (!normalized || normalized === "—") return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? roundInitiative(parsed) : null;
}

function roundInitiative(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 1000) / 1000;
}

function formatHp(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "";
  return Number.isInteger(number) ? String(number) : String(Math.round(number * 100) / 100);
}

function isDelayed(combatant) {
  return Boolean(combatant?.getFlag(MODULE_ID, FLAG_DELAYED));
}

function userControlsCombatant(user, combatant) {
  if (!user || !combatant) return false;
  if (user.isGM) return true;

  const owner = CONST.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? "OWNER";
  const token = combatant.token;
  const actor = combatant.actor ?? token?.actor;

  try {
    if (combatant.isOwner) return true;
    if (token?.testUserPermission?.(user, owner)) return true;
    if (actor?.testUserPermission?.(user, owner)) return true;
  } catch (error) {
    console.warn(`${MODULE_ID} | Permission check failed`, error);
  }

  return false;
}

function activeGM() {
  return game.users
    .filter((user) => user.active && user.isGM)
    .sort((a, b) => a.id.localeCompare(b.id))[0];
}

function notifyRequester(userId, level, message) {
  if (game.user.id === userId) {
    ui.notifications[level]?.(message);
    return;
  }

  game.socket.emit(SOCKET_NAME, {
    type: "request",
    action: "notify",
    userId,
    level,
    message
  });
}

function getActorTypeChoices() {
  const choices = { "": "—" };
  const templateTypes = game.system?.template?.Actor?.types;
  if (Array.isArray(templateTypes)) {
    for (const type of templateTypes) choices[type] = type;
    return choices;
  }

  const typeLabels = CONFIG.Actor?.typeLabels ?? {};
  for (const [key, value] of Object.entries(typeLabels)) choices[key] = value;
  return choices;
}

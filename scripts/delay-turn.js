const MODULE_ID = "universal-delay-turn";
const SOCKET_NAME = `module.${MODULE_ID}`;
const FLAG_DELAYED = "delayed";

let skippingDelayed = false;
let clearingTargets = false;
let detachedTrackerAutoSizeTimer = null;
let detachedTrackerAutoSizeFrame = null;
let detachedTrackerAutoSizeRequest = { app: null, force: false };
let detachedTrackerAutoSizeObservers = new WeakMap();
let combatTrackerRenderFrame = null;
let rightPanelSpaceFrame = null;
let rightPanelSpaceQueue = new Map();
let currentDragPayload = null;
let currentDropPreview = null;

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

  game.settings.register(MODULE_ID, "returnBeforeCurrent", {
    name: "UDT.Settings.ReturnBeforeCurrent.Name",
    hint: "UDT.Settings.ReturnBeforeCurrent.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false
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

  game.settings.register(MODULE_ID, "enableDetachedTrackerResize", {
    name: "UDT.Settings.DetachedTrackerResize.Name",
    hint: "UDT.Settings.DetachedTrackerResize.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: false
  });
});

Hooks.once("ready", () => {
  game.socket.on(SOCKET_NAME, onSocketMessage);
  document.addEventListener("dragover", onGlobalCombatTrackerDragOver, true);
  document.addEventListener("drop", onGlobalCombatTrackerDrop, true);
  window.addEventListener("resize", () => scheduleDetachedCombatTrackerAutoSize({ force: true }));
});

Hooks.on("renderCombatTracker", (_app, html) => {
  injectCombatTrackerControls(html);
  configureDetachedCombatTracker(_app, html);
  scheduleDetachedCombatTrackerAutoSize({ app: _app, force: true });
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
  scheduleCombatTrackerRender();
});

Hooks.on("updateActor", (actor, changed) => {
  const combat = game.combat;
  if (!combat) return;
  if (!combat.combatants.some((combatant) => combatant.actor?.id === actor.id)) return;
  if (shouldRefreshCombatTrackerForActorUpdate(actor, changed, combat)) scheduleCombatTrackerRender();
});

Hooks.on("updateToken", (token, changed) => {
  const combat = game.combat;
  if (!combat) return;
  if (!shouldRefreshCombatTrackerForTokenUpdate(changed)) return;
  if (combat.combatants.some((combatant) => combatant.token?.id === token.id || combatant.tokenId === token.id)) scheduleCombatTrackerRender();
});

Hooks.on("createCombatant", () => scheduleDetachedCombatTrackerAutoSize({ force: true }));
Hooks.on("deleteCombatant", () => scheduleDetachedCombatTrackerAutoSize({ force: true }));
Hooks.on("updateCombatant", () => scheduleDetachedCombatTrackerAutoSize({ force: true }));
Hooks.on("createCombat", () => scheduleDetachedCombatTrackerAutoSize({ force: true }));

// Match Combat Enhancements in the pop-out tracker aspect: do not manage or resize
// the detached Combat Tracker window. Foundry keeps its native pop-out behavior.



function scheduleDetachedCombatTrackerAutoSize({ app = null, force = false } = {}) {
  if (app) detachedTrackerAutoSizeRequest.app = app;
  detachedTrackerAutoSizeRequest.force = detachedTrackerAutoSizeRequest.force || force;
  if (detachedTrackerAutoSizeFrame) return;

  const raf = window.requestAnimationFrame || ((callback) => window.setTimeout(callback, 16));
  detachedTrackerAutoSizeFrame = raf(() => {
    detachedTrackerAutoSizeFrame = null;
    const request = detachedTrackerAutoSizeRequest;
    detachedTrackerAutoSizeRequest = { app: null, force: false };
    runDetachedCombatTrackerAutoSize(request);

    window.clearTimeout(detachedTrackerAutoSizeTimer);
    detachedTrackerAutoSizeTimer = window.setTimeout(() => runDetachedCombatTrackerAutoSize(request), 120);
  });
}

function runDetachedCombatTrackerAutoSize({ app = null, force = false } = {}) {
  window.clearTimeout(detachedTrackerAutoSizeTimer);

  const targets = getDetachedCombatTrackerTargets(app);
  if (!targets.length) return;

  for (const { app: targetApp, element: appElement } of targets) {
    autoSizeDetachedCombatTracker(targetApp, appElement, { force });
  }
  hardEnforceDetachedCombatTrackerScroll();
}

function getDetachedCombatTrackerTargets(app = null) {
  const targets = [];
  const seen = new Set();

  const add = (candidateApp = null, candidateElement = $()) => {
    const appElement = candidateElement?.length ? candidateElement : getDetachedCombatTrackerElement(candidateApp);
    const element = appElement?.[0];
    if (!element || seen.has(element)) return;
    if (!appElement.find("#combat-tracker").length) return;
    const resolvedApp = getDetachedCombatTrackerApp(candidateApp, appElement);
    if (!resolvedApp?.popOut && !appElement.hasClass("window-app")) return;
    seen.add(element);
    targets.push({ app: resolvedApp, element: appElement });
  };

  if (app?.popOut) add(app, getApplicationElement(app, app.element ?? $()));

  if (ui?.windows) {
    for (const candidate of Object.values(ui.windows)) {
      if (!candidate?.popOut) continue;
      const element = candidate?.element ? $(candidate.element) : $();
      if (element.length && element.find("#combat-tracker").length) add(candidate, element);
    }
  }

  $(document).find(".app.window-app #combat-tracker, .window-app #combat-tracker").each((_i, tracker) => {
    const appElement = $(tracker).closest(".app.window-app, .window-app");
    add(null, appElement);
  });

  return targets;
}

function getDetachedCombatTrackerApp(app = null, appElement = $()) {
  if (app?.popOut) return app;

  const element = appElement?.[0];
  if (element && ui?.windows) {
    for (const candidate of Object.values(ui.windows)) {
      const candidateElement = candidate?.element?.[0] ?? candidate?.element;
      if (!candidate?.popOut || !candidateElement) continue;
      if (candidateElement === element || candidateElement.contains?.(element)) return candidate;
    }
  }

  if (ui.combat?.popOut) return ui.combat;
  return app ?? ui.combat;
}

function getDetachedCombatTrackerElement(app = null) {
  const fromApp = app?.element ? $(app.element) : $();
  if (fromApp.length && fromApp.hasClass("udt-detached-combat-tracker")) return fromApp;
  if (fromApp.length && fromApp.hasClass("app") && fromApp.find("#combat-tracker").length && app?.popOut) return fromApp;

  const detached = $(document).find(".app.window-app.udt-detached-combat-tracker, .window-app.udt-detached-combat-tracker").first();
  if (detached.length) return detached;

  const trackerApp = $(document).find(".app.window-app #combat-tracker, .window-app #combat-tracker").first().closest(".app.window-app, .window-app");
  return trackerApp.length ? trackerApp : $();
}

function configureDetachedCombatTracker(app, html) {
  const appElement = getApplicationElement(app, html);
  if (!appElement.length) return;
  if (!app?.popOut && html?.closest?.("#sidebar")?.length) return;
  if (appElement.closest?.("#sidebar")?.length) return;

  const isDetachedWindow = Boolean(app?.popOut || appElement.hasClass("window-app") || appElement.closest(".window-app").length || appElement.find("#combat-tracker").length);
  if (!isDetachedWindow) return;
  if (!appElement.find("#combat-tracker").length) return;

  appElement.addClass("udt-detached-combat-tracker");
  appElement.toggleClass("udt-detached-resizable", getSetting("enableDetachedTrackerResize"));

  const content = appElement.find(":scope > .window-content").first();
  const tracker = appElement.find("#combat-tracker").first();
  content.addClass("udt-detached-window-content");
  tracker.addClass("udt-detached-tracker");

  if (getSetting("enableDetachedTrackerResize")) ensureDetachedTrackerResizeHandle(app, appElement);
  else {
    appElement.find(":scope > .udt-detached-resize-handle").remove();
    appElement.removeData("udtManualHeight");
  }

  ensureDetachedTrackerAutoSizeObserver(app, appElement);
  scheduleDetachedCombatTrackerAutoSize({ app, force: true });
}

function getApplicationElement(app, html) {
  let element = app?.element ? $(app.element) : $();
  if (!element.length || !element.hasClass("app")) element = html.closest(".app.window-app");
  if (!element.length) element = html.closest(".app");
  return element;
}

function autoSizeDetachedCombatTracker(app, appElement, { force = false } = {}) {
  if (!appElement.length) return;
  if (!force && appElement.data("udtManualHeight")) return;

  const element = appElement[0];
  const rect = element.getBoundingClientRect();
  const header = appElement.find(":scope > .window-header").first();
  const content = appElement.find(":scope > .window-content").first();
  const tracker = appElement.find("#combat-tracker").first();
  if (!content.length || !tracker.length) return;

  const headerHeight = Math.ceil(header[0]?.getBoundingClientRect?.().height || 30);
  const top = Math.max(0, rect.top || 0);
  const maxHeight = Math.max(220, Math.floor(window.innerHeight - top - 12));
  const naturalContentHeight = getDetachedTrackerNaturalContentHeight(appElement);
  const desiredHeight = Math.max(180, Math.min(maxHeight, headerHeight + naturalContentHeight + 8));
  const popOutApp = getDetachedCombatTrackerApp(app, appElement);

  setDetachedTrackerHeight(popOutApp, appElement, desiredHeight, { manual: false, naturalContentHeight });
}

function ensureDetachedTrackerResizeHandle(app, appElement) {
  let handle = appElement.find(":scope > .udt-detached-resize-handle").first();
  if (!handle.length) {
    handle = $(`<div class="udt-detached-resize-handle" title="${localize("UDT.Resize.Handle")}" aria-label="${localize("UDT.Resize.Handle")}"></div>`);
    appElement.append(handle);
  }

  if (handle.data("udtResizeBound")) return;
  handle.data("udtResizeBound", true);

  handle.on("mousedown", (event) => {
    event.preventDefault();
    event.stopPropagation();

    const startY = event.clientY;
    const startHeight = Math.ceil(appElement[0]?.getBoundingClientRect?.().height || app.position?.height || 240);
    appElement.data("udtManualHeight", true);
    $(document.body).addClass("udt-resizing-detached-tracker");

    const namespace = `.udtDetachedResize.${app.appId ?? "combat"}`;
    $(document).on(`mousemove${namespace}`, (moveEvent) => {
      moveEvent.preventDefault();
      const delta = moveEvent.clientY - startY;
      setDetachedTrackerHeight(app, appElement, startHeight + delta, { manual: true });
    });

    $(document).one(`mouseup${namespace}`, () => {
      $(document).off(namespace);
      $(document.body).removeClass("udt-resizing-detached-tracker");
    });
  });
}

function ensureDetachedTrackerAutoSizeObserver(app, appElement) {
  const element = appElement?.[0];
  if (!element || detachedTrackerAutoSizeObservers.has(element)) return;

  const tracker = appElement.find("#combat-tracker").first();
  if (!tracker.length || typeof MutationObserver === "undefined") return;

  const observer = new MutationObserver((mutations) => {
    if (!mutations.some((mutation) => mutation.type === "childList")) return;
    scheduleDetachedCombatTrackerAutoSize({ app, force: true });
  });
  observer.observe(tracker[0], { childList: true, subtree: true });
  detachedTrackerAutoSizeObservers.set(element, observer);
}

function setDetachedTrackerHeight(app, appElement, height, { manual = false, naturalContentHeight = null } = {}) {
  const element = appElement[0];
  if (!element) return;

  const rect = element.getBoundingClientRect();
  const top = Math.max(0, rect.top || 0);
  const maxHeight = Math.max(220, Math.floor(window.innerHeight - top - 12));
  const nextHeight = Math.max(180, Math.min(maxHeight, Math.round(height)));
  const popOutApp = getDetachedCombatTrackerApp(app, appElement);

  try {
    popOutApp?.setPosition?.({ height: nextHeight });
    if (popOutApp?.position) popOutApp.position.height = nextHeight;
  } catch (_error) {
    // The DOM fallback below still applies.
  }

  element.style.setProperty("height", `${nextHeight}px`, "important");
  element.style.setProperty("min-height", `${nextHeight}px`, "important");
  element.style.setProperty("max-height", `${nextHeight}px`, "important");
  element.style.setProperty("--udt-detached-height", `${nextHeight}px`);

  if (manual) appElement.data("udtManualHeight", true);
  updateDetachedTrackerScroll(appElement, nextHeight, naturalContentHeight);
  window.requestAnimationFrame(() => updateDetachedTrackerScroll(appElement, nextHeight, naturalContentHeight));
}

function getDetachedTrackerLayoutMetrics(appElement) {
  const content = appElement.find(":scope > .window-content").first();
  const tracker = appElement.find("#combat-tracker").first();
  let list = tracker.find(".directory-list, ol, ul").filter((_i, element) => $(element).find(".combatant").length).first();
  if (!list.length && tracker.length && (tracker.is(".directory-list") || tracker.is("ol") || tracker.is("ul")) && tracker.find(".combatant").length) {
    list = tracker;
  }

  const isVisible = (element) => {
    if (!element) return false;
    const style = window.getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden";
  };

  const outerHeight = (element) => {
    if (!element || !isVisible(element)) return 0;
    return Math.ceil($(element).outerHeight(true) || element.getBoundingClientRect?.().height || 0);
  };

  const contentStyle = content.length ? window.getComputedStyle(content[0]) : null;
  const trackerStyle = tracker.length ? window.getComputedStyle(tracker[0]) : null;
  const listStyle = list.length ? window.getComputedStyle(list[0]) : null;

  const contentPadding = contentStyle
    ? (parseFloat(contentStyle.paddingTop) || 0) + (parseFloat(contentStyle.paddingBottom) || 0)
    : 0;
  const trackerPadding = trackerStyle
    ? (parseFloat(trackerStyle.paddingTop) || 0) + (parseFloat(trackerStyle.paddingBottom) || 0)
    : 0;
  const listPadding = listStyle
    ? (parseFloat(listStyle.paddingTop) || 0) + (parseFloat(listStyle.paddingBottom) || 0)
    : 0;

  const rows = tracker.length ? tracker.find(".combatant").not(".udt-drop-ghost").toArray().filter(isVisible) : [];
  const expectedRows = Math.max(rows.length, Number(game.combat?.combatants?.size ?? 0));
  let rowHeight = 70;
  let measuredRowsHeight = 0;
  for (const row of rows) {
    const h = outerHeight(row);
    if (h > 0) {
      measuredRowsHeight += h;
      rowHeight = Math.max(rowHeight, h);
    }
  }
  const rowsHeight = Math.max(measuredRowsHeight, expectedRows * rowHeight);

  let listExtraHeight = 0;
  if (list.length) {
    for (const child of list.children().toArray()) {
      if (!isVisible(child)) continue;
      if ($(child).hasClass("combatant") || $(child).find(".combatant").length) continue;
      listExtraHeight += outerHeight(child);
    }
  }

  let trackerNonListHeight = 0;
  if (tracker.length) {
    for (const child of tracker.children().toArray()) {
      if (!isVisible(child)) continue;
      if (list.length && child === list[0]) continue;
      if ($(child).hasClass("combatant") || $(child).find(".combatant").length) continue;
      trackerNonListHeight += outerHeight(child);
    }
  }

  let contentNonTrackerHeight = 0;
  if (content.length) {
    for (const child of content.children().toArray()) {
      if (!isVisible(child)) continue;
      if (tracker.length && child === tracker[0]) continue;
      contentNonTrackerHeight += outerHeight(child);
    }
  }

  const listNaturalHeight = rowsHeight + listExtraHeight + listPadding;
  const trackerNaturalHeight = trackerNonListHeight + trackerPadding + listNaturalHeight;
  const contentNaturalHeight = contentNonTrackerHeight + contentPadding + trackerNaturalHeight + 4;

  return {
    content,
    tracker,
    list,
    rowsHeight,
    listExtraHeight,
    trackerNonListHeight,
    contentNonTrackerHeight,
    contentPadding,
    trackerPadding,
    listPadding,
    rowHeight: Math.ceil(rowHeight),
    expectedRows,
    listNaturalHeight: Math.ceil(listNaturalHeight),
    trackerNaturalHeight: Math.ceil(trackerNaturalHeight),
    contentNaturalHeight: Math.max(180, Math.ceil(contentNaturalHeight))
  };
}

function getDetachedTrackerNaturalContentHeight(appElement) {
  return getDetachedTrackerLayoutMetrics(appElement).contentNaturalHeight;
}

function getDetachedTrackerNonTrackerContentHeight(appElement) {
  return getDetachedTrackerLayoutMetrics(appElement).contentNonTrackerHeight;
}

function updateDetachedTrackerScroll(appElement, appHeight = null, naturalContentHeight = null) {
  const header = appElement.find(":scope > .window-header").first();
  const metrics = getDetachedTrackerLayoutMetrics(appElement);
  const { content, tracker, list } = metrics;
  if (!content.length || !tracker.length) return;

  const headerHeight = Math.ceil(header[0]?.getBoundingClientRect?.().height || 30);
  const height = appHeight ?? Math.ceil(appElement[0]?.getBoundingClientRect?.().height || 240);
  const availableContent = Math.max(120, height - headerHeight);
  const natural = naturalContentHeight ?? metrics.contentNaturalHeight;

  const trackerAvailable = Math.max(80, availableContent - metrics.contentNonTrackerHeight - metrics.contentPadding);
  const listAvailable = Math.max(40, trackerAvailable - metrics.trackerNonListHeight - metrics.trackerPadding);
  const rowsThatFit = Math.max(1, Math.floor((listAvailable - metrics.listExtraHeight - metrics.listPadding) / Math.max(1, metrics.rowHeight || 70)));
  const needsScroll = natural > availableContent + 2
    || metrics.listNaturalHeight > listAvailable + 2
    || metrics.trackerNaturalHeight > trackerAvailable + 2
    || metrics.expectedRows > rowsThatFit;

  appElement.toggleClass("udt-detached-needs-scroll", needsScroll);

  content[0].style.setProperty("height", `${availableContent}px`, "important");
  content[0].style.setProperty("max-height", `${availableContent}px`, "important");
  content[0].style.setProperty("overflow-x", "hidden", "important");
  content[0].style.setProperty("overflow-y", needsScroll ? "scroll" : "hidden", "important");
  content[0].style.setProperty("scrollbar-gutter", needsScroll ? "stable" : "auto", "important");

  tracker[0].style.setProperty("height", `${trackerAvailable}px`, "important");
  tracker[0].style.setProperty("max-height", `${trackerAvailable}px`, "important");
  tracker[0].style.setProperty("overflow-y", needsScroll ? "scroll" : "hidden", "important");
  tracker[0].style.setProperty("overflow-x", "hidden", "important");
  tracker[0].style.setProperty("scrollbar-gutter", needsScroll ? "stable" : "auto", "important");

  if (list.length) {
    const listHeight = needsScroll ? listAvailable : Math.min(metrics.listNaturalHeight, listAvailable);
    const roundedListHeight = Math.max(40, Math.ceil(listHeight));
    list[0].style.setProperty("height", `${roundedListHeight}px`, "important");
    list[0].style.setProperty("max-height", `${roundedListHeight}px`, "important");
    list[0].style.setProperty("overflow-y", needsScroll ? "scroll" : "hidden", "important");
    list[0].style.setProperty("overflow-x", "hidden", "important");
    list[0].style.setProperty("scrollbar-gutter", needsScroll ? "stable" : "auto", "important");
  }
}


function hardEnforceDetachedCombatTrackerScroll() {
  const seen = new Set();
  const trackers = Array.from(document.querySelectorAll("[id='combat-tracker']"))
    .filter((tracker) => tracker && !tracker.closest?.("#sidebar"));

  for (const trackerElement of trackers) {
    const appElement = trackerElement.closest?.(".app.window-app, .window-app, .app")
      ?? trackerElement.closest?.(".window-content")?.parentElement;
    if (!appElement || seen.has(appElement)) continue;
    seen.add(appElement);
    hardEnforceDetachedCombatTrackerWindow($(appElement), $(trackerElement));
  }
}

function hardEnforceDetachedCombatTrackerWindow(appElement, trackerOverride = $()) {
  const element = appElement?.[0];
  if (!element) return;

  const tracker = trackerOverride?.length
    ? trackerOverride
    : appElement.find("[id='combat-tracker']").filter((_i, trackerElement) => !trackerElement.closest?.("#sidebar")).first();

  if (!tracker.length) return;

  const content = appElement.find(":scope > .window-content").first().length
    ? appElement.find(":scope > .window-content").first()
    : $(tracker[0]?.closest?.(".window-content"));

  if (!content.length) return;

  appElement.addClass("udt-detached-combat-tracker");
  content.addClass("udt-detached-window-content");
  tracker.addClass("udt-detached-tracker");

  const header = appElement.find(":scope > .window-header").first();
  const headerHeight = Math.ceil(header[0]?.getBoundingClientRect?.().height || 30);
  const rect = element.getBoundingClientRect();
  const top = Math.max(0, Math.ceil(rect.top || 0));
  const viewportHeight = Math.max(240, Math.floor(window.innerHeight || document.documentElement.clientHeight || 720));
  const maxAppHeight = Math.max(220, viewportHeight - top - 8);
  const maxContentHeight = Math.max(120, maxAppHeight - headerHeight);

  const rows = tracker.find(".combatant").not(".udt-drop-ghost").toArray()
    .filter((row) => {
      const style = window.getComputedStyle(row);
      return style.display !== "none" && style.visibility !== "hidden";
    });

  let measuredRowsHeight = 0;
  let rowHeight = 70;
  for (const row of rows) {
    const h = Math.ceil($(row).outerHeight(true) || row.getBoundingClientRect?.().height || 0);
    if (h > 0) {
      measuredRowsHeight += h;
      rowHeight = Math.max(rowHeight, h);
    }
  }

  const expectedRows = Math.max(rows.length, Number(game.combat?.combatants?.size ?? 0));
  const rowsHeight = Math.max(measuredRowsHeight, expectedRows * rowHeight);

  const contentScrollHeight = Math.ceil(content[0].scrollHeight || 0);
  const trackerScrollHeight = Math.ceil(tracker[0].scrollHeight || 0);
  const naturalHeight = Math.max(contentScrollHeight, trackerScrollHeight, rowsHeight + 80);
  const needsScroll = naturalHeight > maxContentHeight + 2 || (rect.bottom || 0) > viewportHeight - 8;

  element.style.setProperty("max-height", `${maxAppHeight}px`, "important");
  element.style.setProperty("overflow", "hidden", "important");
  element.style.setProperty("--udt-detached-content-max", `${maxContentHeight}px`);

  content[0].style.setProperty("max-height", `${maxContentHeight}px`, "important");
  content[0].style.setProperty("overflow-x", "hidden", "important");
  content[0].style.setProperty("overflow-y", needsScroll ? "auto" : "hidden", "important");
  content[0].style.setProperty("scrollbar-gutter", "stable", "important");

  // The tracker and its list also get auto overflow so the scrollbar appears
  // even when the system uses the tracker/list as the actual scroll container.
  tracker[0].style.setProperty("max-height", `${maxContentHeight}px`, "important");
  tracker[0].style.setProperty("overflow-x", "hidden", "important");
  tracker[0].style.setProperty("overflow-y", needsScroll ? "auto" : "hidden", "important");
  tracker[0].style.setProperty("scrollbar-gutter", "stable", "important");

  const lists = tracker.find(".directory-list, ol, ul").filter((_i, list) => $(list).find(".combatant").length);
  for (const listElement of lists.toArray()) {
    listElement.style.setProperty("max-height", `${maxContentHeight}px`, "important");
    listElement.style.setProperty("overflow-x", "hidden", "important");
    listElement.style.setProperty("overflow-y", needsScroll ? "auto" : "hidden", "important");
    listElement.style.setProperty("scrollbar-gutter", "stable", "important");
  }

  appElement.toggleClass("udt-detached-needs-scroll", needsScroll);
}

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

    const initiativeRolled = combatant.initiative !== null && combatant.initiative !== undefined;
    const delayed = isDelayed(combatant);

    row.addClass("udt-enhanced-combatant");
    row.toggleClass("udt-unrolled", !initiativeRolled);
    row.toggleClass("udt-delayed", initiativeRolled && delayed);

    updateHealthRing(row, combatant);

    const rightPanel = ensureRightPanel(row);
    rightPanel.empty();

    if (getSetting("enableHealthPanel")) {
      const hp = resolveHpData(combatant);
      hideNativeHpResource(row, hp);
      hideNativeSystemHpMax(row, hp);
      addHealthPanel(rightPanel, combat, combatant, hp);
    }

    if (initiativeRolled) {
      if (canDisplayDelayButton(combat, combatant)) addDelayButton(rightPanel, combat, combatant, delayed);
      else if (delayed) addDelayedBadge(rightPanel);

      if (getSetting("enableInlineInitiative") && shouldShowInitiativeToUser(combatant)) {
        addInitiativeEditor(rightPanel, combat, combatant);
        row.addClass("udt-hide-native-initiative");
      } else if (getSetting("hideNonAllyInitiative") && !game.user.isGM && !isFriendlyOrOwned(combatant)) {
        row.addClass("udt-hide-native-initiative");
      } else {
        row.removeClass("udt-hide-native-initiative");
      }

    } else {
      row.removeClass("udt-dragging udt-drop-before udt-drop-after udt-hide-native-initiative");
      // Keep Foundry's native Roll Initiative control visible and do not add a custom die.
    }

    if (getSetting("enableDragReorder")) {
      bindDropTarget(row, combat, combatant);
      if (canChangeInitiative(game.user, combatant)) makeRowDraggable(row, combat, combatant);
      else clearRowDragState(row);
    } else {
      clearRowDragState(row);
    }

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
  const rowElement = row?.[0];
  const panelElement = panel?.[0];
  if (!rowElement || !panelElement) return;

  rightPanelSpaceQueue.set(rowElement, panelElement);
  if (rightPanelSpaceFrame) return;

  const raf = window.requestAnimationFrame || ((callback) => window.setTimeout(callback, 16));
  rightPanelSpaceFrame = raf(() => {
    rightPanelSpaceFrame = null;
    const entries = Array.from(rightPanelSpaceQueue.entries());
    rightPanelSpaceQueue.clear();

    for (const [queuedRow, queuedPanel] of entries) {
      if (!queuedRow.isConnected || !queuedPanel.isConnected) continue;
      const width = Math.ceil(queuedPanel.getBoundingClientRect?.().width || 68);
      queuedRow.style?.setProperty("--udt-right-panel-width", `${Math.max(width, 68)}px`);
    }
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

  const { width, height } = getPortraitDimensions(image);
  const parent = image.parent();
  if (!parent.hasClass("udt-image-wrapper") && !parent.hasClass("ce-image-wrapper")) {
    image.wrap(`<div class="udt-image-wrapper"></div>`);
  }

  const wrapper = image.parent();
  wrapper.addClass("udt-image-wrapper");
  wrapper[0]?.style?.setProperty("--udt-image-width", `${width}px`);
  wrapper[0]?.style?.setProperty("--udt-image-height", `${height}px`);
  wrapper.append(`<span class="udt-health-ring" title="${label}" aria-label="${label}" style="--udt-hp-percent: ${percent * 100}%; --udt-hp-color: ${color};"></span>`);
}

function getPortraitDimensions(image) {
  const element = image?.[0];
  const style = element ? window.getComputedStyle(element) : null;
  const rawWidth = Number(element?.offsetWidth)
    || parseFloat(style?.width)
    || Number(image?.width?.())
    || 36;
  const rawHeight = Number(element?.offsetHeight)
    || parseFloat(style?.height)
    || Number(image?.height?.())
    || rawWidth
    || 36;

  return {
    width: clampPortraitDimension(rawWidth),
    height: clampPortraitDimension(rawHeight)
  };
}

function clampPortraitDimension(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return 36;
  return Math.round(Math.max(24, Math.min(64, number)));
}

function addRollInitiativeButton(panel, combat, combatant) {
  const label = localize("UDT.Button.RollInitiative");
  const button = $(`
    <a class="combatant-control udt-init-roll-control udt-no-row-drag" title="${label}" aria-label="${label}">
      <i class="fas fa-dice-d20"></i>
    </a>
  `);

  button.on("click", async (event) => {
    event.preventDefault();
    event.stopPropagation();
    await requestRollInitiative(combat.id, combatant.id);
  });

  panel.append(button);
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
    return;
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
  row.addClass("udt-row-draggable");
  row.attr("draggable", "true");
  if (row.data("udtRowDragBound")) return;
  row.data("udtRowDragBound", true);

  row.on("dragstart", (event) => {
    if (!getSetting("enableDragReorder") || !canChangeInitiative(game.user, combatant)) {
      event.preventDefault();
      return;
    }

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
    currentDragPayload = payload;

    originalEvent.dataTransfer.effectAllowed = "move";
    originalEvent.dataTransfer.setData("text/plain", JSON.stringify(payload));
    originalEvent.dataTransfer.setData("application/json", JSON.stringify(payload));

    const image = row.find(".token-image, img").first()[0];
    if (image && originalEvent.dataTransfer.setDragImage) originalEvent.dataTransfer.setDragImage(image, 24, 24);

    row.addClass("udt-dragging");
    createDragGhostFromRow(row);
  });

  row.on("dragend", async () => {
    if (currentDropPreview?.combatId === combat.id && currentDropPreview?.combatantId === combatant.id) {
      await commitDropPreview();
      return;
    }
    clearDropClasses();
  });
}

function clearRowDragState(row) {
  row
    .removeClass("udt-row-draggable udt-dragging udt-drop-before udt-drop-after")
    .removeAttr("draggable data-udt-drop-label");
}

function shouldIgnoreRowDrag(target) {
  const element = $(target);
  return Boolean(element.closest(".udt-no-row-drag, .udt-delay-control, .udt-panel-initiative-editor, .udt-hp-input, .combatant-control, input, textarea, select, button, a").length);
}


function getCombatantRowId(row) {
  return String(row?.attr?.("data-combatant-id") || row?.data?.("combatantId") || row?.data?.("combatant-id") || "");
}

function isNoOpDropForRow(draggedId, targetRow, position = "after") {
  draggedId = String(draggedId ?? "");
  if (!draggedId || !targetRow?.length) return false;

  const targetId = getCombatantRowId(targetRow);
  if (!targetId) return false;
  if (draggedId === String(targetId)) return true;

  const container = targetRow.closest(".directory-list, ol, ul, [id='combat-tracker']");
  const rows = (container.length ? container : $(document))
    .find(".combatant[data-combatant-id]")
    .not(".udt-drop-ghost")
    .toArray();

  const ids = rows.map((row) => String($(row).attr("data-combatant-id") || $(row).data("combatantId") || ""));
  const draggedIndex = ids.indexOf(draggedId);
  const targetIndex = ids.indexOf(String(targetId));
  if (draggedIndex < 0 || targetIndex < 0) return false;

  // These placements show a ghost but do not change the real order.
  if (position === "before" && targetIndex === draggedIndex + 1) return true;
  if (position === "after" && targetIndex === draggedIndex - 1) return true;
  return false;
}

function isNoOpDrop(combat, draggedId, targetId, position = "after") {
  if (!combat || !draggedId || !targetId) return false;
  draggedId = String(draggedId);
  targetId = String(targetId);
  if (draggedId === targetId) return true;

  const ids = getOrderedCombatants(combat).map((combatant) => String(combatant.id));
  const draggedIndex = ids.indexOf(draggedId);
  const targetIndex = ids.indexOf(targetId);
  if (draggedIndex < 0 || targetIndex < 0) return false;

  if (position === "before" && targetIndex === draggedIndex + 1) return true;
  if (position === "after" && targetIndex === draggedIndex - 1) return true;
  return false;
}

function bindDropTarget(row, combat, targetCombatant) {
  if (row.data("udtDropBound")) return;
  row.data("udtDropBound", true);

  row.on("dragover", (event) => {
    if (!getSetting("enableDragReorder")) return;
    const dragPayload = getDragPayload(event.originalEvent);
    if (!dragPayload || dragPayload.module !== MODULE_ID) return;
    if (dragPayload.combatId !== combat.id) return;

    const position = getDropPosition(event.originalEvent, row[0]);
    if (isNoOpDropForRow(dragPayload.combatantId, row, position)) {
      row.removeClass("udt-drop-before udt-drop-after").removeAttr("data-udt-drop-label");
      clearDropGhost();
      currentDropPreview = null;
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.originalEvent.dataTransfer.dropEffect = "move";

    row.attr("data-udt-drop-label", localize("UDT.Drop.PlaceHere"));
    row.toggleClass("udt-drop-before", position === "before");
    row.toggleClass("udt-drop-after", position === "after");
    updateDropGhost(row, dragPayload, position);
  });

  row.on("dragleave", () => row.removeClass("udt-drop-before udt-drop-after"));

  row.on("drop", async (event) => {
    if (!getSetting("enableDragReorder")) return;
    const dragPayload = getDragPayload(event.originalEvent);
    if (!dragPayload || dragPayload.module !== MODULE_ID) return;
    if (dragPayload.combatId !== combat.id) return;

    const preview = currentDropPreview && currentDropPreview.targetCombatantId === targetCombatant.id
      ? currentDropPreview
      : { position: getDropPosition(event.originalEvent, row[0]) };
    const position = preview.position || "after";
    if (isNoOpDropForRow(dragPayload.combatantId, row, position)) {
      clearDropClasses();
      clearDropGhost();
      currentDropPreview = null;
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    clearDropClasses();

    await requestReorderCombatant(combat.id, dragPayload.combatantId, targetCombatant.id, position);
  });
}

function createDragGhostFromRow(row) {
  clearDropGhost();
  const ghost = row.clone(false, false);
  ghost.removeAttr("id draggable data-udt-drop-label data-combatant-id");
  ghost.removeData();
  ghost.removeClass("udt-dragging udt-drop-before udt-drop-after active hover");
  ghost.addClass("udt-drop-ghost udt-enhanced-combatant");
  ghost.find("[id]").removeAttr("id");
  ghost.find("input, textarea, select").prop("disabled", true).attr("tabindex", "-1");
  ghost.find(".udt-right-panel a, .combatant-control").removeAttr("title aria-label");
  ghost.data("udtSourceCombatantId", row.attr("data-combatant-id") || row.data("combatantId"));
  $(document.body).data("udtDropGhost", ghost);
  return ghost;
}

function updateDropGhost(targetRow, dragPayload, position) {
  if (!dragPayload?.combatantId) return;

  let ghost = $(document.body).data("udtDropGhost");
  if (!ghost?.length) {
    const sourceRow = $(document).find(`.combatant[data-combatant-id="${dragPayload.combatantId}"]`).not(".udt-drop-ghost").first();
    if (!sourceRow.length) return;
    ghost = createDragGhostFromRow(sourceRow);
  }

  const targetCombatantId = getCombatantRowId(targetRow);
  if (isNoOpDropForRow(dragPayload.combatantId, targetRow, position)) {
    clearDropGhost();
    targetRow.removeClass("udt-drop-before udt-drop-after").removeAttr("data-udt-drop-label");
    currentDropPreview = null;
    return;
  }

  const samePreview = currentDropPreview
    && currentDropPreview.combatId === dragPayload.combatId
    && currentDropPreview.combatantId === dragPayload.combatantId
    && currentDropPreview.targetCombatantId === targetCombatantId
    && currentDropPreview.position === position;
  const alreadyPlaced = samePreview
    && ((position === "before" && ghost[0]?.nextElementSibling === targetRow[0])
      || (position !== "before" && ghost[0]?.previousElementSibling === targetRow[0]));

  currentDropPreview = {
    combatId: dragPayload.combatId,
    combatantId: dragPayload.combatantId,
    targetCombatantId,
    position
  };

  if (alreadyPlaced) return;
  if (targetRow[0] === ghost[0]) return;
  if (position === "before") targetRow.before(ghost);
  else targetRow.after(ghost);

  bindDropGhostEvents(ghost);
  ghost.show().css({ display: "flex" });
}

function bindDropGhostEvents(ghost) {
  if (!ghost?.length || ghost.data("udtGhostDropBound")) return;
  ghost.data("udtGhostDropBound", true);

  ghost.on("dragover", (event) => {
    if (!currentDropPreview) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.originalEvent?.dataTransfer) event.originalEvent.dataTransfer.dropEffect = "move";
  });

  ghost.on("drop", async (event) => {
    if (!currentDropPreview) return;
    event.preventDefault();
    event.stopPropagation();

    await commitDropPreview();
  });
}

async function commitDropPreview() {
  const preview = currentDropPreview;
  if (!preview?.combatId || !preview?.combatantId || !preview?.targetCombatantId) return false;

  if (isNoOpDrop(game.combat, preview.combatantId, preview.targetCombatantId, preview.position || "after")) {
    clearDropClasses();
    clearDropGhost();
    currentDropPreview = null;
    return false;
  }

  clearDropClasses();
  await requestReorderCombatant(preview.combatId, preview.combatantId, preview.targetCombatantId, preview.position || "after");
  return true;
}

function onGlobalCombatTrackerDragOver(event) {
  if (!currentDropPreview) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
}

function onGlobalCombatTrackerDrop(event) {
  if (!currentDropPreview) return;

  event.preventDefault();
  event.stopPropagation();
  void commitDropPreview();
}

function clearDropGhost() {
  const ghost = $(document.body).data("udtDropGhost");
  if (ghost?.length) ghost.remove();
  $(document.body).removeData("udtDropGhost");
  currentDropPreview = null;
}

function getDragPayload(event) {
  if (currentDragPayload?.module === MODULE_ID) return currentDragPayload;

  try {
    const raw = event?.dataTransfer?.getData("application/json") || event?.dataTransfer?.getData("text/plain");
    if (raw) return JSON.parse(raw);
  } catch (_error) {
    // Fall through to the in-memory payload set on dragstart.
  }

  return currentDragPayload;
}

function getDropPosition(event, element) {
  const rect = element.getBoundingClientRect();
  const y = event.clientY - rect.top;
  return y < rect.height / 2 ? "before" : "after";
}

function clearDropClasses() {
  currentDragPayload = null;
  clearDropGhost();
  $(document).find(".udt-dragging, .udt-drop-before, .udt-drop-after")
    .removeClass("udt-dragging udt-drop-before udt-drop-after")
    .removeAttr("data-udt-drop-label");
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
  if (!combat || !combatant) return;

  const action = isDelayed(combatant) ? "return" : "delay";

  if (game.user.isGM) {
    await executeSocketAction({ action, combatId, combatantId, userId: game.user.id });
    return;
  }

  if (!activeGM()) return;

  game.socket.emit(SOCKET_NAME, {
    type: "request",
    action,
    combatId,
    combatantId,
    userId: game.user.id
  });
}

async function requestRollInitiative(combatId, combatantId) {
  if (game.user.isGM) {
    await executeSocketAction({ action: "rollInitiative", combatId, combatantId, userId: game.user.id });
    return;
  }

  if (!activeGM()) return;

  game.socket.emit(SOCKET_NAME, {
    type: "request",
    action: "rollInitiative",
    combatId,
    combatantId,
    userId: game.user.id
  });
}

async function requestSetInitiative(combatId, combatantId, initiative) {
  if (game.user.isGM) {
    await executeSocketAction({ action: "setInitiative", combatId, combatantId, initiative, userId: game.user.id });
    return;
  }

  if (!activeGM()) return;

  game.socket.emit(SOCKET_NAME, {
    type: "request",
    action: "setInitiative",
    combatId,
    combatantId,
    initiative,
    userId: game.user.id
  });
}

async function requestSetHp(combatId, combatantId, rawValue) {
  if (game.user.isGM) {
    await executeSocketAction({ action: "setHp", combatId, combatantId, rawValue, userId: game.user.id });
    return;
  }

  if (!activeGM()) return;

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

  if (!activeGM()) return;

  game.socket.emit(SOCKET_NAME, {
    type: "request",
    action: "reorder",
    combatId,
    combatantId,
    targetCombatantId,
    position,
    userId: game.user.id
  });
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
    if (!isAllowedTopNotification(payload.message)) return;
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
  if (payload.action === "rollInitiative") return rollInitiativeForCombatant(combat, combatant, requester);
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

  scheduleCombatTrackerRender();
  notifyRequester(requester.id, "info", localize("UDT.Notify.Delayed"));

  if (combat.combatant?.id === combatant.id) await combat.nextTurn();
}

async function returnCombatant(combat, combatant, requester, gmOverride = false) {
  if (!isDelayed(combatant)) return notifyRequester(requester.id, "warn", localize("UDT.Notify.NotDelayed"));
  if (!gmOverride && !userControlsCombatant(requester, combatant)) return notifyRequester(requester.id, "warn", localize("UDT.Notify.NoPermission"));

  const returnBeforeCurrent = getSetting("returnBeforeCurrent");
  const newInitiative = returnBeforeCurrent
    ? getInitiativeBeforeCurrent(combat, combatant)
    : getInitiativeAfterCurrent(combat, combatant);
  await combatant.unsetFlag(MODULE_ID, FLAG_DELAYED);

  if (returnBeforeCurrent && shouldReflowReturnBeforeCurrent(combat, combatant)) {
    await reflowReturnBeforeCurrent(combat, combatant.id);
  } else {
    await combat.setInitiative(combatant.id, newInitiative);
  }

  if (returnBeforeCurrent) await setCombatTurnToCombatant(combat, combatant.id);
  scheduleCombatTrackerRender();
  notifyRequester(requester.id, "info", localize(returnBeforeCurrent ? "UDT.Notify.ReturnedImmediate" : "UDT.Notify.Returned"));
}

async function rollInitiativeForCombatant(combat, combatant, requester) {
  if (!requester?.isGM && !userControlsCombatant(requester, combatant)) return notifyRequester(requester.id, "warn", localize("UDT.Notify.NoPermission"));
  if (combatant.initiative !== null && combatant.initiative !== undefined) return;

  if (typeof combat.rollInitiative === "function") {
    await combat.rollInitiative([combatant.id]);
  }
  scheduleCombatTrackerRender();
  scheduleDetachedCombatTrackerAutoSize({ force: true });
}

async function setInitiativeForCombatant(combat, combatant, requester, initiative) {
  const value = Number(initiative);
  if (!Number.isFinite(value)) return notifyRequester(requester.id, "warn", localize("UDT.Notify.BadInitiative"));

  if (!canRequesterChangeInitiative(requester, combatant)) return notifyRequester(requester.id, "warn", localize("UDT.Notify.NoPermission"));

  await combat.setInitiative(combatant.id, roundInitiative(value));
  scheduleCombatTrackerRender();
  notifyRequester(requester.id, "info", localize("UDT.Notify.InitiativeChanged"));
}

async function setHpForCombatant(combat, combatant, requester, rawValue) {
  if (!canRequesterEditHp(requester, combatant)) return notifyRequester(requester.id, "warn", localize("UDT.Notify.NoPermission"));

  const hp = resolveHpData(combatant);
  if (!hp?.updatePath || !hp.actor) return notifyRequester(requester.id, "warn", localize("UDT.Notify.NoHpPath"));

  const parsed = parseHpInput(rawValue, hp.value, hp.max);
  if (parsed === null) return notifyRequester(requester.id, "warn", localize("UDT.Notify.BadHp"));

  await hp.actor.update({ [hp.updatePath]: parsed });
  scheduleCombatTrackerRender();
}

async function reorderCombatant(combat, combatant, requester, targetCombatantId, position) {
  if (!canRequesterChangeInitiative(requester, combatant)) return notifyRequester(requester.id, "warn", localize("UDT.Notify.NoPermission"));

  const target = combat.combatants.get(targetCombatantId);
  if (!target) return notifyRequester(requester.id, "warn", localize("UDT.Notify.NoCombatant"));

  if (getSetting("reflowTiedInitiative")) {
    const reflowed = await reflowCombatantOrder(combat, combatant.id, target.id, position);
    if (reflowed) {
      scheduleCombatTrackerRender();
      return notifyRequester(requester.id, "info", localize("UDT.Notify.Reordered"));
    }
  }

  const newInitiative = getInitiativeForDrop(combat, combatant.id, target.id, position);
  await combat.setInitiative(combatant.id, newInitiative);
  scheduleCombatTrackerRender();
  notifyRequester(requester.id, "info", localize("UDT.Notify.Reordered"));
}

async function reflowCombatantOrder(combat, draggedId, targetId, position = "after") {
  const ordered = getOrderedCombatants(combat)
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
  await updateCombatantsToStrictOrder(combat, ordered);
  return true;
}

async function reflowReturnBeforeCurrent(combat, returningId) {
  const returning = combat.combatants.get(returningId);
  const current = combat.combatant;
  if (!returning || !current) return false;

  const ordered = getOrderedCombatants(combat)
    .filter((combatant) => combatant.id !== returningId);
  const currentIndex = ordered.findIndex((combatant) => combatant.id === current.id);
  if (currentIndex < 0) return false;

  ordered.splice(currentIndex, 0, returning);
  await updateCombatantsToStrictOrder(combat, ordered);
  return true;
}

async function updateCombatantsToStrictOrder(combat, ordered) {
  const top = Math.max(...ordered.map((combatant) => numericInitiative(combatant, 0)), ordered.length) + ordered.length;
  const updates = ordered.map((combatant, index) => ({
    _id: combatant.id,
    initiative: roundInitiative(top - index)
  }));

  await combat.updateEmbeddedDocuments("Combatant", updates, {});
}

function shouldReflowReturnBeforeCurrent(combat, returningCombatant) {
  const turns = getOrderedCombatants(combat);
  const current = combat.combatant;
  if (!current) return false;

  const currentIndex = Number.isInteger(combat.turn) ? combat.turn : turns.findIndex((combatant) => combatant.id === current.id);
  const previous = turns
    .slice(0, Math.max(currentIndex, 0))
    .reverse()
    .find((combatant) => combatant.id !== returningCombatant.id && !isDelayed(combatant));
  if (!previous) return false;

  const previousInitiative = Number(previous.initiative);
  const currentInitiative = Number(current.initiative);
  return !(Number.isFinite(previousInitiative) && Number.isFinite(currentInitiative) && previousInitiative > currentInitiative);
}

async function skipDelayedCombatant(combat) {
  if (skippingDelayed) return;
  if (!combat?.started) return;

  const current = combat.combatant;
  if (!current || !isDelayed(current)) return;

  const available = combat.turns.filter((combatant) => !isDelayed(combatant));
  if (!available.length) {
    // Notification suppressed by module preference: only delay/return messages are shown.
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

function scheduleCombatTrackerRender() {
  if (!ui?.combat?.render) return;
  if (combatTrackerRenderFrame) return;

  const raf = window.requestAnimationFrame || ((callback) => window.setTimeout(callback, 16));
  combatTrackerRenderFrame = raf(() => {
    combatTrackerRenderFrame = null;
    ui.combat?.render(false);
  });
}

function shouldRefreshCombatTrackerForActorUpdate(actor, changed, combat) {
  const paths = getChangedPaths(changed);
  if (!paths.length) return true;

  if (changedPathsMatch(paths, ["name", "img", "type", "prototypeToken", "ownership"])) return true;

  const hpPaths = new Set(["system.attributes.hp", "system.hp", "system.health", "system.resources.hp"]);
  const combatants = Array.from(combat?.combatants?.values?.() ?? [])
    .filter((combatant) => combatant.actor?.id === actor?.id);

  for (const combatant of combatants) {
    const hp = resolveHpData(combatant);
    if (hp?.updatePath) hpPaths.add(hp.updatePath);
  }

  return changedPathsMatch(paths, Array.from(hpPaths));
}

function shouldRefreshCombatTrackerForTokenUpdate(changed) {
  const paths = getChangedPaths(changed);
  if (!paths.length) return true;

  return changedPathsMatch(paths, [
    "name",
    "img",
    "texture",
    "bar1",
    "bar2",
    "displayBars",
    "disposition",
    "actorId",
    "actorLink",
    "hidden",
    "effects",
    "overlayEffect",
    "delta"
  ]);
}

function getChangedPaths(changed) {
  if (!changed || typeof changed !== "object") return [];

  try {
    const flattenObject = globalThis.foundry?.utils?.flattenObject;
    if (typeof flattenObject === "function") return Object.keys(flattenObject(changed));
  } catch (_error) {
    // Fall back to the small local flattener below.
  }

  return flattenObjectPaths(changed);
}

function flattenObjectPaths(value, prefix = "", paths = []) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    if (prefix) paths.push(prefix);
    return paths;
  }

  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === "object" && !Array.isArray(child)) flattenObjectPaths(child, path, paths);
    else paths.push(path);
  }

  return paths;
}

function changedPathsMatch(paths, targets) {
  return paths.some((path) => targets.some((target) => pathMatchesTarget(path, target)));
}

function pathMatchesTarget(path, target) {
  if (!path || !target) return false;
  return path === target || path.startsWith(`${target}.`) || target.startsWith(`${path}.`);
}

async function setCombatTurnToCombatant(combat, combatantId) {
  if (!combat || !combatantId) return false;
  if (typeof combat.setupTurns === "function") combat.setupTurns();

  const turnIndex = getOrderedCombatants(combat).findIndex((combatant) => combatant.id === combatantId);
  if (turnIndex < 0) return false;
  if (combat.turn === turnIndex) return true;

  await combat.update({ turn: turnIndex });
  return true;
}

function getOrderedCombatants(combat) {
  const turns = Array.isArray(combat?.turns) ? combat.turns.filter(Boolean) : [];
  if (turns.length) return [...turns];

  const collection = combat?.combatants;
  const combatants = collection?.contents
    ? [...collection.contents]
    : Array.from(collection?.values?.() ?? []);

  return combatants.sort(compareCombatantsByInitiative);
}

function compareCombatantsByInitiative(a, b) {
  const aInitiative = Number(a?.initiative);
  const bInitiative = Number(b?.initiative);
  const aHasInitiative = Number.isFinite(aInitiative);
  const bHasInitiative = Number.isFinite(bInitiative);

  if (aHasInitiative && bHasInitiative && Math.abs(bInitiative - aInitiative) > 0.0001) return bInitiative - aInitiative;
  if (aHasInitiative !== bHasInitiative) return aHasInitiative ? -1 : 1;
  return String(a?.id ?? "").localeCompare(String(b?.id ?? ""));
}

function getInitiativeAfterCurrent(combat, returningCombatant) {
  const turns = getOrderedCombatants(combat);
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

function getInitiativeBeforeCurrent(combat, returningCombatant) {
  const turns = getOrderedCombatants(combat);
  const current = combat.combatant;
  const currentInitiative = Number(current?.initiative ?? 0);
  const currentIndex = Number.isInteger(combat.turn) ? combat.turn : turns.findIndex((combatant) => combatant.id === current?.id);

  const previous = turns
    .slice(0, Math.max(currentIndex, 0))
    .reverse()
    .find((combatant) => combatant.id !== returningCombatant.id && !isDelayed(combatant));

  if (!current) return roundInitiative(numericInitiative(returningCombatant, 0));
  if (!previous) return roundInitiative(currentInitiative + 1);

  const previousInitiative = Number(previous.initiative ?? currentInitiative + 1);
  if (previousInitiative > currentInitiative) return roundInitiative((previousInitiative + currentInitiative) / 2);
  return roundInitiative(currentInitiative + 0.001);
}

function getInitiativeForDrop(combat, draggedId, targetId, position = "after") {
  const ordered = getOrderedCombatants(combat)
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
  if (!isAllowedTopNotification(message)) return;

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

function isAllowedTopNotification(message) {
  const allowed = new Set([
    localize("UDT.Notify.Delayed"),
    localize("UDT.Notify.Returned"),
    localize("UDT.Notify.ReturnedImmediate"),
    "Ход отложен.",
    "Боец возвращён в инициативу после текущего хода.",
    "Turn delayed.",
    "Combatant returned to initiative after the current turn.",
    "Combatant returned to initiative and takes the current turn."
  ]);
  return allowed.has(String(message ?? ""));
}

function getActorTypeChoices() {
  const choices = { "": "—" };
  const templateTypes = globalThis.game?.system?.template?.Actor?.types;
  if (Array.isArray(templateTypes)) {
    for (const type of templateTypes) choices[type] = type;
    return choices;
  }

  const typeLabels = globalThis.CONFIG?.Actor?.typeLabels ?? {};
  for (const [key, value] of Object.entries(typeLabels)) choices[key] = value;
  return choices;
}

# Universal Delay Turn

Universal Delay Turn is a Foundry VTT v11 module for system-agnostic combat tracker improvements.

## Version 1.3.45

- Stabilized the portrait health-ring wrapper during combat tracker redraws so the ring no longer briefly stretches into an oval/capsule.
- Kept the initiative, delay/return, drag/drop, HP, and tracker optimization changes from 1.3.44 unchanged.

## Version 1.3.44

- Added a module setting that lets a returning delayed combatant take the current turn by being placed before the active combatant.
- Optimized combat tracker refreshes, detached tracker sizing, drag preview updates, and token update handling to reduce FPS drops.
- Fixed drag/drop no-op detection so valid moves to the top of initiative are not hidden by Foundry's internal combatant collection order.
- Drag/drop targets now remain available around combatants whose initiative has not been rolled yet.

## Version 1.3.17

- Raised marker buttons slightly without changing their horizontal position.
- Moved status/effect icons significantly higher so they remain inside the combatant row.
- Other layout values are unchanged from 1.3.16.


- Returned effects to the lower row and pushed them below the controls/HP line.
- Slightly enlarged effect icons while keeping them below markers.
- Raised the HP block back to the same visual level as combatant controls/markers.
- Kept actor name positioning from the previous working layout.


## 1.3.16

- Returned effect icons to the lower row below markers and HP.
- Slightly enlarged effect icons and prevented them from overlapping the top row.
- Raised the HP block to the marker/control line.
- Kept actor names in the previous position.

## 1.3.16

- Changed delayed hourglass animation to continuous clockwise rotation.
- Hovering a delayed hourglass still switches to the return/play icon.
- Raised actor names slightly.
- Aligned current and maximum HP digits more closely.
- Moved portraits slightly to the right.
- Moved hourglass controls slightly to the right and made them a little larger.
- Made effect icons smaller, lowered them, and prevented clipping.

## Features

- Delay/Return button for combatants.
- Player delay requests are routed to the active GM client through `game.socket`.
- Delayed combatants are visually marked and can be auto-skipped.
- Drag/drop combatant reordering by dragging the whole combatant row.
- Quick inline initiative editing in the combat tracker.
- Compact HP editing in the combat tracker.
- Absolute and relative HP changes, such as `18`, `-10`, or `+3`, without success pop-up notifications.
- Optional HP clamp above maximum.
- Optional HP clamp below zero.
- Radial health ring around combatant portraits.
- Optional initiative reflow when dragged combatants have tied initiative values.
- Optional automatic target clearing on turn/round changes and combat end.
- Optional hiding of hostile/neutral initiative values from players.

## Installation

1. Extract the `universal-delay-turn` folder into `FoundryVTT/Data/modules/`.
2. Restart Foundry VTT.
3. Enable the module in your world.
4. Configure the module from Configure Settings → Module Settings.

## Notes

The HP display tries to use the token's Bar 1 attribute first, then falls back to `system.attributes.hp`. You can override this in the module settings by entering a system path such as `attributes.hp`.

This module does not require Combat Enhancements. If you use this version, you should usually disable Combat Enhancements to avoid duplicate controls.


## 1.3.16

- Slightly increased the whole combatant row height.
- Lowered and enlarged the module HP block and maximum HP value.
- Lowered displayed effect icons in the combatant row.
- Centered the portrait relative to the taller row.
- Enlarged the delay/return hourglass control.
- Kept separate HP maximum and minimum clamp settings.


## 1.3.16

- Adjusted HP/max HP vertical alignment.
- Moved portraits slightly upward and actor names upward.
- Made effect icons much smaller and lower in the row.
- Enlarged and shifted the delay icon slightly right.
- Added waiting animation for delayed combatants; hovering a delayed button shows the return/play icon.


## 1.3.16

- Returned effect icons to the lower row below markers and HP.
- Slightly enlarged effect icons and prevented them from overlapping the top row.
- Raised the HP block to the marker/control line.
- Kept actor names in the previous position.

## 1.3.16

- Slowed the delayed-turn hourglass animation and added a short pause after each half-turn.
- Moved status/effect icons into a separate lower row inside each combatant entry.
- Increased effect icon container height and overflow protection to avoid clipping.


## 1.3.16

- Перестроена раскладка строки бойца по зонам: имя сверху, маркеры и HP в средней строке, эффекты на отдельной нижней строке.
- Эффекты больше не должны перекрывать маркеры и HP.
- HP, часики и инициатива закреплены в правом блоке, а имя растянуто по верхней строке.

### 1.3.16

- Marker buttons are moved slightly left so they no longer crawl into the HP area.
- The effect row is moved upward so status icons stay inside the combatant row.

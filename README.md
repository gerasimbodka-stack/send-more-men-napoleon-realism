# SEND MORE MEN — Napoleonic Realism & Bayonet Overhaul

**A deep AI, bayonet fencing, formations, and black-powder realism overhaul for the Napoleonic Era in *SEND MORE MEN* (`La Grande Armée`, `The British 1815`, `The Prussian Army 1813`).**

![Line & Square vs Cavalry](assets/shot1.jpg)

---

## Key Features (English)

### 1. Bayonet Fencing & Passive Impalement
* **Active Bayonet Fencing:** Custom thrust, lunge, parry-riposte (`bayo_riposte`), and close-quarters musket-butt smash (`bayo_butt`) to push enemies back into bayonet reach.
* **Trained Guard:** Napoleonic bayonet infantry actively parry frontal melee blows (even during attack recovery) and fight in interlocking bayonet walls.
* **Passive Bayonet Impalement:** Charging cavalry or running enemy infantry that slam into braced, leveled bayonets impale themselves on contact—stopping their momentum dead with hit-stop, stagger, and morale shock.
* **Two-Rank Bayonet Wall:** Second-rank soldiers step into staggered gaps behind the front rank and thrust over/between shoulders (`2.85 m` reach).

### 2. Real Napoleonic Tactics & Formation Perks
* **Auto-Square (*Carré*):** Disciplined infantry automatically forms a double-rank hollow square when enemy cavalry threatens (`<30 m`), bristling with bayonets outward while remaining vulnerable to artillery.
* **Second-Rank Bullet Screening:** Soldiers in the 2nd+ rank behind an active front rank take **55% reduced damage** from frontal musket/arrow fire.
* **Line Volley Discipline:** Coordinated rank volleys, faster reload cadence in Line (`-12%`), and ballistic target leading against galloping cavalry.
* **Non-Intrusive AI:** Fully compatible with the game's AI General, stone walls/cover, and direct player control (`pc`).

### 3. Black Powder, Weather & Command
* **Black Powder Smoke & Weather:** Rich white powder smoke clouds, first-fire close-range shock volleys, barrel fouling, and mild flintlock misfires/slower reloads in rain & snow.
* **Officers & Eagles/Colours:** Living officers & standard bearers steady morale, speed up reloads, and rally routing men; losing an Eagle/Colour triggers a localized morale crisis.
* **Distinct Historical Skill Tiers:** Old Guard / Highlanders / Grenadiers (`elite`) vs Regular Line vs Prussian Landwehr (`militia`) vs Skirmishers (`95th Rifles`, `Voltigeurs`, `Jaegers`).

### 4. Tactical HUD (`F9` or `Alt+N`)
* Optional in-battle overlay showing weather, powder smoke, formations, morale, and one-click manual formation orders (**Line / Column / Square / Bayonet Charge / Auto AI**) plus live module toggles.

---

## Screenshots

| | |
|---|---|
| ![Volley Fire](assets/shot5.jpg) | ![Cavalry Clash](assets/shot3.jpg) |
| ![Powder Smoke](assets/shot2.jpg) | ![Battlefield View](assets/shot4.jpg) |
| ![Hougoumont Wall Defense](assets/shot6.jpg) | ![Bayonet Melee at the Gate](assets/shot7.jpg) |

---

## 1-Click Installation (Windows / Steam)

1. Close **SEND MORE MEN** if it is running.
2. Download and extract the release `.zip` anywhere.
3. Double-click **`install_mod.bat`** — it automatically finds your Steam installation, creates an untouched backup (`resources/app.asar.bak`), patches `app.asar` with the external mod loader, and installs `mods/`.
4. Launch the game normally from Steam!

### Uninstall / Online Multiplayer
* Double-click **`uninstall_mod.bat`** to restore the exact original `app.asar` from `app.asar.bak` and remove `mods/`.
* *(Note: Deep simulation mods are intended for single-player. Restore vanilla before playing online multiplayer, and re-run `install_mod.bat` after Steam game updates.)*

---

## Описание (Русский)

Глубокая переработка наполеоновской эпохи для **SEND MORE MEN** (`La Grande Armée`, `The British 1815`, `The Prussian Army 1813`):

* **Штыковой бой и пассивное насаживание:** фехтование на штыках (выпады, удар прикладом в упор, парирование и контратака-рипост), уколы в два ряда через плечи первой шеренги (`2.85 м`), а также **мгновенное насаживание бегущей пехоты и конницы** на выставленный штык с остановкой разгона.
* **Построения и их реальные бонусы:** автоматическое **Каре** против кавалерии, защита 2-й шеренги от фронтальных пуль (`-55%` урона), ускоренная перезарядка в Линии, упреждение при стрельбе по скачущей коннице и полная совместимость с ИИ-генералом, укрытиями за стенами и прямым управлением бойцом.
* **Чёрный порох, погода и выучка:** густой дым, осечки в дождь, влияние офицеров и потери знамён, а также историческая разница между гвардией, линейной пехотой и ополчением (`Landwehr`).
* **Установка в 1 клик:** закрой игру, запусти `install_mod.bat` (делает бэкап `app.asar.bak`), запускай игру в Steam. Удаление — через `uninstall_mod.bat`.

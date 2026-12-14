# RuneLite integration

## Stage 1: local spike (current)

`RuneDexSpikePlugin` is a **development-only, read-only** plugin (SPEC §8, ADR-001). It loads only in RuneLite developer mode, never sends input, never changes menus, draws nothing and makes no network calls. It logs what the client reports so the sync plugin can be built on verified behaviour. It is never distributed.

Built from the official [RuneLite example-plugin](https://github.com/runelite/example-plugin) template (commit `46e14f2`, 1 October 2026), against RuneLite client **1.13.10** (`latest.release` at the time). The Gradle wrapper jar was checked against Gradle's published SHA-256. `src/test/resources/logback-test.xml` keeps RuneLite's BSD-2 notice.

### Run it

```sh
cd integrations/runelite
./gradlew test   # unit tests
./gradlew run    # launches the RuneLite development client with the spike loaded
```

Log in inside the development client, following RuneLite's [Using Jagex Accounts](https://github.com/runelite/runelite/wiki/Using-Jagex-Accounts) guide (edited 27 October 2026): click the Jagex auth panel button in the sidebar, choose **Add Jagex Account**, complete the Jagex login window, select the character and press **Play Now**. Log out of any other RuneLite first. The older `--insecure-write-credentials` / `credentials.properties` method is no longer used. RuneDex never sees your credentials.

On macOS with Java 17+, the `run` task adds `--add-exports java.desktop/com.apple.eawt=ALL-UNNAMED`; without it RuneLite fails at startup with an `IllegalAccessError`.

Output appears in the terminal and in `~/.runelite/logs/client.log`. Filter it with:

```sh
grep "RuneDex spike" ~/.runelite/logs/client.log
```

### What to check (record results in ADR-001)

1. **Before login:** the startup line reports the account hash state on the login screen (expected `present=false, equalsMinusOne=true`).
2. **Log in:** the game state reaches `LOGGED_IN`, then the RSN is observed and the account hash reports `present=true`. Note whether inventory, equipment and stat events arrive automatically on login, and how many stat events fire.
3. **Equip and unequip an item:** an `equipment changed` line with the slot count.
4. **Move, drop or pick up an inventory item:** an `inventory changed` line.
5. **Gain XP:** a `stat <Skill>` line with the new XP.
6. **Open the bank:** a `bank observed` line with occupied and total slots. Close and reopen it to see whether it fires again.
7. **Log out:** the state returns to `LOGIN_SCREEN` and the account hash goes back to `present=false`.
8. **Hop worlds** (optional): note the `HOPPING` and `LOADING` states and whether containers re-fire.

The account hash value itself is never logged, and container logs contain counts, not contents.

## Stage 2: sync proof of concept (`RuneDexSyncPlugin`)

Development only (`developerPlugin = true`), never distributed until the Plugin Hub question is answered (`docs/policy-review.md`). It sends only what you tick, only after pairing, and only to the RuneDex ingest endpoint (`POST /v1/pair`, `POST /v1/telemetry`). It never writes to Firestore and never logs the device token, account hash or item contents.

### Pair and sync, step by step

**In the RuneDex app**
1. Go to the **Character** tab and tap **Pair RuneLite to sync inventory**. An 8-character code appears, valid for 10 minutes.

**In the RuneLite development client** (`./gradlew run`)

2. Click the **wrench** (Configuration) icon in the right-hand sidebar.
3. Type **RuneDex** in the search box and click the **cog** next to **RuneDex Sync** to open its settings. Leave the plugin's on/off switch on.
4. Under **Share**, tick what RuneDex may receive: **Inventory**, **Equipment**, **Skills**, **Bank**. All are off by default.
5. Type the code into **Pairing code**.
6. Turn on **Sync with RuneDex** and accept RuneLite's warning that this sends your IP address to a third-party server.
   - The app now shows **Code accepted by RuneLite**.
7. Log in to the game (Jagex auth panel, **Play Now**).
   - The app shows **Paired**, then **Connected to RuneLite** with your equipment, inventory and skills a few seconds later.
   - Any plugin messages (for example "Paired with RuneDex") appear in the game chat once you are in game.

### What to expect
- Changes are grouped and sent about 3 seconds after they happen; a heartbeat is sent every 60 seconds while idle.
- Logging out shows **Logged out** in the app; if RuneLite goes quiet for 2 minutes the app shows **RuneLite not responding** and keeps the last known state.
- **Disconnect** a client in the app under **Settings → RuneLite devices**. The plugin stops syncing and says so in chat; pair again to resume.
- Logging in to a different game account in the same client is rejected (`ACCOUNT_MISMATCH`); pair that account as its own character.
- Changing what you share after pairing: turning a category off stops it immediately; turning one on needs a new pairing code, because consent is recorded at pairing time.

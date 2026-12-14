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

## Stage 2: sync plugin

Phase 2, and only relied on after a written answer from the Plugin Hub maintainers (`docs/policy-review.md`).

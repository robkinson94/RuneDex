package dev.robkinson94.runedex.spike;

import dev.robkinson94.runedex.sync.RuneDexSyncPlugin;
import net.runelite.client.RuneLite;
import net.runelite.client.externalplugins.ExternalPluginManager;

/** Launches the RuneLite development client with the spike and sync plugins (`./gradlew run`). */
public class RuneDexSpikePluginLauncher
{
	public static void main(String[] args) throws Exception
	{
		ExternalPluginManager.loadBuiltin(RuneDexSpikePlugin.class, RuneDexSyncPlugin.class);
		RuneLite.main(args);
	}
}

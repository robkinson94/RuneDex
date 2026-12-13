package dev.robkinson94.runedex.spike;

import net.runelite.client.RuneLite;
import net.runelite.client.externalplugins.ExternalPluginManager;

/** Launches the RuneLite development client with the spike loaded (`./gradlew run`). */
public class RuneDexSpikePluginLauncher
{
	public static void main(String[] args) throws Exception
	{
		ExternalPluginManager.loadBuiltin(RuneDexSpikePlugin.class);
		RuneLite.main(args);
	}
}

package dev.robkinson94.runedex.sync;

import net.runelite.client.config.Config;
import net.runelite.client.config.ConfigGroup;
import net.runelite.client.config.ConfigItem;
import net.runelite.client.config.ConfigSection;

@ConfigGroup(RuneDexSyncConfig.GROUP)
public interface RuneDexSyncConfig extends Config
{
	String GROUP = "runedex-sync";
	String PAIRING_CODE = "pairingCode";
	String SYNC_ENABLED = "syncEnabled";
	String DEVICE_TOKEN = "deviceToken";
	String INSTALLATION_ID = "installationId";

	@ConfigSection(name = "Share", description = "Choose which data RuneDex may receive. All off by default.", position = 0)
	String SHARE_SECTION = "share";

	@ConfigSection(name = "Advanced", description = "Development settings", position = 10, closedByDefault = true)
	String ADVANCED_SECTION = "advanced";

	@ConfigItem(keyName = "shareInventory", name = "Inventory", description = "Share your 28 inventory slots", section = SHARE_SECTION, position = 1)
	default boolean shareInventory()
	{
		return false;
	}

	@ConfigItem(keyName = "shareEquipment", name = "Equipment", description = "Share your worn equipment", section = SHARE_SECTION, position = 2)
	default boolean shareEquipment()
	{
		return false;
	}

	@ConfigItem(keyName = "shareSkills", name = "Skills", description = "Share skill levels and XP", section = SHARE_SECTION, position = 3)
	default boolean shareSkills()
	{
		return false;
	}

	@ConfigItem(keyName = "shareBank", name = "Bank", description = "Share bank contents when you open your bank", section = SHARE_SECTION, position = 4)
	default boolean shareBank()
	{
		return false;
	}

	@ConfigItem(keyName = "shareQuests", name = "Quests", description = "Share which quests you have started and finished", section = SHARE_SECTION, position = 5)
	default boolean shareQuests()
	{
		return false;
	}

	@ConfigItem(
		keyName = PAIRING_CODE,
		name = "Pairing code",
		description = "The 8-character code shown in the RuneDex app under Character, Pair RuneLite",
		position = 6
	)
	default String pairingCode()
	{
		return "";
	}

	@ConfigItem(
		keyName = SYNC_ENABLED,
		name = "Sync with RuneDex",
		description = "Send the data you chose to share to your RuneDex account",
		warning = "This feature submits your IP address to a 3rd-party server not controlled or verified by RuneLite developers",
		position = 7
	)
	default boolean syncEnabled()
	{
		return false;
	}

	@ConfigItem(
		keyName = "apiBaseUrl",
		name = "API URL",
		description = "RuneDex sync endpoint (development project)",
		section = ADVANCED_SECTION,
		position = 11
	)
	default String apiBaseUrl()
	{
		return "https://europe-west2-runedex-4ac63.cloudfunctions.net/syncApi";
	}

	@ConfigItem(keyName = DEVICE_TOKEN, name = "", description = "", hidden = true, secret = true)
	default String deviceToken()
	{
		return "";
	}

	@ConfigItem(keyName = INSTALLATION_ID, name = "", description = "", hidden = true)
	default String installationId()
	{
		return "";
	}
}

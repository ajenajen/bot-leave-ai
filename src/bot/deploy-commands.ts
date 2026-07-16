import { REST, Routes } from "discord.js";
import { CONFIG, hasDiscordCredentials } from "../config";
import { data as laData } from "./commands/la";
import { data as laYaoData } from "./commands/laYao";

const commands = [laData.toJSON(), laYaoData.toJSON()];

/**
 * Deploys slash commands to Discord's API.
 * Registers to Guild ID (immediate update) if provided, otherwise registers Globally.
 */
export async function deploySlashCommands() {
  if (!hasDiscordCredentials()) {
    return; // Silent bypass
  }

  const rest = new REST({ version: "10" }).setToken(CONFIG.DISCORD_TOKEN);

  try {
    if (CONFIG.GUILD_ID) {
      // Split by comma in case the user specified multiple Guild IDs
      const guildIds = CONFIG.GUILD_ID.split(",")
        .map((id) => id.trim())
        .filter(Boolean);

      for (const guildId of guildIds) {
        try {
          await rest.put(
            Routes.applicationGuildCommands(CONFIG.CLIENT_ID, guildId),
            { body: commands }
          );
        } catch (guildErr) {
          console.error(`❌ [Bot] Failed to register slash commands in Guild ID: ${guildId}. Error:`, guildErr);
        }
      }
    } else {
      await rest.put(
        Routes.applicationCommands(CONFIG.CLIENT_ID),
        { body: commands }
      );
    }
  } catch (error) {
    console.error("❌ [Bot] Failed to register slash commands with Discord REST API:", error);
  }
}

// Allow script execution directly via 'npm run deploy-commands'
if (require.main === module) {
  deploySlashCommands();
}

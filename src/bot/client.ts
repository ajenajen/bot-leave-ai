import { Client, GatewayIntentBits, Interaction } from "discord.js";
import { CONFIG, hasDiscordCredentials } from "../config";
import * as laCommand from "./commands/la";
import * as laYaoCommand from "./commands/laYao";

/**
 * Initializes and logs in the Gengar Leave Bot.
 * Returns the logged-in Client, or null if credentials are not configured.
 */
export async function startDiscordBot(): Promise<Client | null> {
  if (!hasDiscordCredentials()) {
    return null; // Return silently to avoid log pollution
  }

  const client = new Client({
    intents: [GatewayIntentBits.Guilds], // Minimum intent required for Slash Commands & Autocomplete
  });

  // Client Ready Event
  client.once("ready", (c) => {
    console.log(`🤖 Bot logged in as ${c.user.tag}`);
  });

  // Client Interaction (Slash Command / Autocomplete) Handler
  client.on("interactionCreate", async (interaction: Interaction) => {
    try {
      // 1. Handle Slash Command execution
      if (interaction.isChatInputCommand()) {
        const { commandName } = interaction;

        console.log(`🤖 Command /${commandName} called by @${interaction.user.username}`);

        if (commandName === "ลา") {
          await laCommand.execute(interaction);
        } else if (commandName === "ลายาว") {
          await laYaoCommand.execute(interaction);
        }
      } 
      // 2. Handle Autocomplete queries
      else if (interaction.isAutocomplete()) {
        const { commandName } = interaction;

        if (commandName === "ลา") {
          await laCommand.autocomplete(interaction);
        }
      }
    } catch (err: any) {
      // Ignore "Unknown interaction" (code 10062) which is a harmless Discord API timeout.
      // This happens when a user types quickly (causing Discord to cancel older autocomplete requests)
      // or during a server Cold Start (where container boot time exceeds Discord's 3-second response window).
      if (err?.code === 10062) {
        return; // Silent bypass to prevent log pollution
      }
      console.error("❌ [Bot] Exception caught during interaction processing:", err);
    }
  });

  try {
    await client.login(CONFIG.DISCORD_TOKEN);
    return client;
  } catch (err) {
    console.error("❌ [Bot] Failed to login to Discord Gateway. Check your DISCORD_TOKEN:", err);
    return null;
  }
}

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deploySlashCommands = deploySlashCommands;
const discord_js_1 = require("discord.js");
const config_1 = require("../config");
const la_1 = require("./commands/la");
const laYao_1 = require("./commands/laYao");
const commands = [la_1.data.toJSON(), laYao_1.data.toJSON()];
/**
 * Deploys slash commands to Discord's API.
 * Registers to Guild ID (immediate update) if provided, otherwise registers Globally.
 */
async function deploySlashCommands() {
    if (!(0, config_1.hasDiscordCredentials)()) {
        return; // Silent bypass
    }
    const rest = new discord_js_1.REST({ version: "10" }).setToken(config_1.CONFIG.DISCORD_TOKEN);
    try {
        if (config_1.CONFIG.GUILD_ID) {
            // Split by comma in case the user specified multiple Guild IDs
            const guildIds = config_1.CONFIG.GUILD_ID.split(",")
                .map((id) => id.trim())
                .filter(Boolean);
            for (const guildId of guildIds) {
                try {
                    await rest.put(discord_js_1.Routes.applicationGuildCommands(config_1.CONFIG.CLIENT_ID, guildId), { body: commands });
                }
                catch (guildErr) {
                    console.error(`❌ [Bot] Failed to register slash commands in Guild ID: ${guildId}. Error:`, guildErr);
                }
            }
        }
        else {
            await rest.put(discord_js_1.Routes.applicationCommands(config_1.CONFIG.CLIENT_ID), { body: commands });
        }
    }
    catch (error) {
        console.error("❌ [Bot] Failed to register slash commands with Discord REST API:", error);
    }
}
// Allow script execution directly via 'npm run deploy-commands'
if (require.main === module) {
    deploySlashCommands();
}

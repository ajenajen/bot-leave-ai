"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.startDiscordBot = startDiscordBot;
const discord_js_1 = require("discord.js");
const config_1 = require("../config");
const laCommand = __importStar(require("./commands/la"));
const laYaoCommand = __importStar(require("./commands/laYao"));
/**
 * Initializes and logs in the Gengar Leave Bot.
 * Returns the logged-in Client, or null if credentials are not configured.
 */
async function startDiscordBot() {
    if (!(0, config_1.hasDiscordCredentials)()) {
        return null; // Return silently to avoid log pollution
    }
    const client = new discord_js_1.Client({
        intents: [discord_js_1.GatewayIntentBits.Guilds], // Minimum intent required for Slash Commands & Autocomplete
    });
    // Client Ready Event
    client.once("ready", (c) => {
        console.log(`🤖 Bot logged in as ${c.user.tag}`);
    });
    // Client Interaction (Slash Command / Autocomplete) Handler
    client.on("interactionCreate", async (interaction) => {
        try {
            // 1. Handle Slash Command execution
            if (interaction.isChatInputCommand()) {
                const { commandName } = interaction;
                console.log(`🤖 Command /${commandName} called by @${interaction.user.username}`);
                if (commandName === "ลา") {
                    await laCommand.execute(interaction);
                }
                else if (commandName === "ลายาว") {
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
        }
        catch (err) {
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
        await client.login(config_1.CONFIG.DISCORD_TOKEN);
        return client;
    }
    catch (err) {
        console.error("❌ [Bot] Failed to login to Discord Gateway. Check your DISCORD_TOKEN:", err);
        return null;
    }
}

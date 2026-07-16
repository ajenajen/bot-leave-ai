import * as dotenv from "dotenv";
import * as path from "path";

// Load environment variables from .env file
dotenv.config();

export const CONFIG = {
  DISCORD_TOKEN: process.env.DISCORD_TOKEN || "",
  CLIENT_ID: process.env.CLIENT_ID || "",
  GUILD_ID: process.env.GUILD_ID || "",
  PORT: parseInt(process.env.PORT || "3000", 10),
  NODE_ENV: process.env.NODE_ENV || "development",
};

/**
 * Validates that basic Discord credentials are provided.
 * Returns true if both are present, false otherwise.
 */
export function hasDiscordCredentials(): boolean {
  return !!CONFIG.DISCORD_TOKEN && !!CONFIG.CLIENT_ID;
}

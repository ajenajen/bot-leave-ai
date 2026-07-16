"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = __importDefault(require("./server/app"));
const client_1 = require("./bot/client");
const deploy_commands_1 = require("./bot/deploy-commands");
const dbService_1 = require("./services/dbService");
const msTeamsService_1 = require("./services/msTeamsService");
const config_1 = require("./config");
async function bootstrap() {
    try {
        // 1. Initialize local JSON database silently
        await dbService_1.dbService.init();
        // 2. Start the Express HTTP Web Server (Must bind to port FIRST to pass GCP Health Checks)
        const PORT = config_1.CONFIG.PORT;
        app_1.default.listen(PORT, async () => {
            console.log(`🚀 Gengar Leave Bot started on port ${PORT}`);
            // 3. Deploy commands and start Discord Bot in the background silently
            try {
                await (0, deploy_commands_1.deploySlashCommands)();
                await (0, client_1.startDiscordBot)();
                // 4. Pre-warm Microsoft Teams Calendar service asynchronously on boot
                msTeamsService_1.msTeamsService.preWarm().catch((msErr) => {
                    console.error("❌ [MS Teams Sync] Background pre-warm failed:", msErr);
                });
            }
            catch (botErr) {
                console.error("❌ [Discord] Background bot startup failed:", botErr);
            }
        });
    }
    catch (err) {
        console.error("❌ Fatal error during application startup:", err);
        process.exit(1);
    }
}
// Start the application
bootstrap();

import app from "./server/app";
import { startDiscordBot } from "./bot/client";
import { deploySlashCommands } from "./bot/deploy-commands";
import { dbService } from "./services/dbService";
import { msTeamsService } from "./services/msTeamsService";
import { CONFIG } from "./config";

async function bootstrap() {
  try {
    // 1. Initialize local JSON database silently
    await dbService.init();

    // 2. Start the Express HTTP Web Server (Must bind to port FIRST to pass GCP Health Checks)
    const PORT = CONFIG.PORT;
    app.listen(PORT, async () => {
      console.log(`🚀 Gengar Leave Bot started on port ${PORT}`);

      // 3. Deploy commands and start Discord Bot in the background silently
      try {
        await deploySlashCommands();
        await startDiscordBot();

        // 4. Pre-warm Microsoft Teams Calendar service asynchronously on boot
        msTeamsService.preWarm().catch((msErr) => {
          console.error("❌ [MS Teams Sync] Background pre-warm failed:", msErr);
        });
      } catch (botErr) {
        console.error("❌ [Discord] Background bot startup failed:", botErr);
      }
    });

  } catch (err) {
    console.error("❌ Fatal error during application startup:", err);
    process.exit(1);
  }
}

// Start the application
bootstrap();

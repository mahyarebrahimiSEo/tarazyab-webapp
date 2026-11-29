import { createApp } from "./app";
import { env } from "./config/env.config";
import { prisma } from "./config/prisma.config";
import { pushLiveLog } from "./queues/event.workers";

const app = createApp();

const server = app.listen(env.PORT, "127.0.0.1", () => {
  pushLiveLog(
    "INFO",
    "Bootstrap",
    `TarazYab Layered Backend running securely on http://127.0.0.1:${env.PORT}`
  );
});

// Graceful Shutdown (Doc 09)
async function shutdown(signal: string) {
  pushLiveLog("WARN", "Bootstrap", `Received ${signal}. Draining requests gracefully...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

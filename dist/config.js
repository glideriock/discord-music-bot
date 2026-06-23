import "dotenv/config";
import path from "node:path";
const requiredValues = ["DISCORD_TOKEN", "DISCORD_CLIENT_ID"];
for (const key of requiredValues) {
    if (!process.env[key]) {
        throw new Error(`Missing required environment variable: ${key}`);
    }
}
export const config = {
    discordToken: process.env.DISCORD_TOKEN,
    discordClientId: process.env.DISCORD_CLIENT_ID,
    discordGuildId: process.env.DISCORD_GUILD_ID,
    ytDlpPath: process.env.YT_DLP_PATH ?? "yt-dlp",
    reminderDataFile: path.resolve(process.env.REMINDER_DATA_FILE ?? "data/reminders.json"),
    leaveAfterIdleMs: Number(process.env.LEAVE_AFTER_IDLE_SECONDS ?? 300) * 1000
};

import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { config } from "../config.js";
import { formatDuration } from "../utils/format.js";
class ReminderService {
    client = null;
    reminders = [];
    timers = new Map();
    maxTimeoutMs = 2_147_483_647;
    async start(client) {
        this.client = client;
        await this.load();
        for (const reminder of this.reminders) {
            this.schedule(reminder);
        }
    }
    async createReminder(interaction) {
        const minutes = interaction.options.getInteger("minutes", true);
        const message = interaction.options.getString("message", true);
        const dueAt = new Date(Date.now() + minutes * 60_000);
        const reminder = {
            id: randomUUID(),
            userId: interaction.user.id,
            channelId: interaction.channelId,
            guildId: interaction.guildId,
            message,
            dueAt: dueAt.toISOString(),
            createdAt: new Date().toISOString()
        };
        this.reminders.push(reminder);
        await this.save();
        this.schedule(reminder);
        await interaction.reply({
            content: `Reminder set for ${formatDuration(minutes * 60)} from now.`,
            ephemeral: true
        });
    }
    async listReminders(interaction) {
        const userReminders = this.reminders
            .filter((reminder) => reminder.userId === interaction.user.id)
            .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));
        if (userReminders.length === 0) {
            await interaction.reply({ content: "You do not have pending reminders.", ephemeral: true });
            return;
        }
        const lines = userReminders.slice(0, 10).map((reminder, index) => {
            const secondsLeft = Math.ceil((Date.parse(reminder.dueAt) - Date.now()) / 1000);
            return `${index + 1}. ${formatDuration(secondsLeft)}: ${reminder.message}`;
        });
        await interaction.reply({ content: lines.join("\n"), ephemeral: true });
    }
    async load() {
        try {
            const content = await fs.readFile(config.reminderDataFile, "utf8");
            this.reminders = JSON.parse(content);
        }
        catch (error) {
            const nodeError = error;
            if (nodeError.code !== "ENOENT") {
                throw error;
            }
            this.reminders = [];
            await this.save();
        }
    }
    async save() {
        await fs.mkdir(path.dirname(config.reminderDataFile), { recursive: true });
        await fs.writeFile(config.reminderDataFile, `${JSON.stringify(this.reminders, null, 2)}\n`, "utf8");
    }
    schedule(reminder) {
        const delay = Date.parse(reminder.dueAt) - Date.now();
        if (delay <= 0) {
            void this.deliver(reminder);
            return;
        }
        const nextDelay = Math.min(delay, this.maxTimeoutMs);
        const timer = setTimeout(() => {
            this.timers.delete(reminder.id);
            if (delay > this.maxTimeoutMs) {
                this.schedule(reminder);
            }
            else {
                void this.deliver(reminder);
            }
        }, nextDelay);
        this.timers.set(reminder.id, timer);
    }
    async deliver(reminder) {
        if (!this.client) {
            return;
        }
        try {
            const channel = await this.client.channels.fetch(reminder.channelId);
            if (channel?.isTextBased() && "send" in channel) {
                await channel.send(`<@${reminder.userId}> reminder: ${reminder.message}`);
            }
        }
        catch (error) {
            console.error(`Failed to deliver reminder ${reminder.id}:`, error);
        }
        finally {
            this.reminders = this.reminders.filter((storedReminder) => storedReminder.id !== reminder.id);
            this.timers.delete(reminder.id);
            await this.save();
        }
    }
}
export const reminderService = new ReminderService();

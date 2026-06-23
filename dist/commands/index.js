import { SlashCommandBuilder } from "discord.js";
import { musicService } from "../services/musicService.js";
import { reminderService } from "../services/reminderService.js";
export const commands = [
    {
        data: new SlashCommandBuilder()
            .setName("play")
            .setDescription("Play a YouTube URL or search query.")
            .addStringOption((option) => option
            .setName("query")
            .setDescription("A YouTube URL or search text.")
            .setRequired(true)),
        execute: async (interaction) => musicService.play(interaction)
    },
    {
        data: new SlashCommandBuilder().setName("skip").setDescription("Skip the current track."),
        execute: async (interaction) => musicService.skip(interaction)
    },
    {
        data: new SlashCommandBuilder().setName("stop").setDescription("Stop playback and clear the queue."),
        execute: async (interaction) => musicService.stop(interaction)
    },
    {
        data: new SlashCommandBuilder().setName("pause").setDescription("Pause playback."),
        execute: async (interaction) => musicService.pause(interaction)
    },
    {
        data: new SlashCommandBuilder().setName("resume").setDescription("Resume playback."),
        execute: async (interaction) => musicService.resume(interaction)
    },
    {
        data: new SlashCommandBuilder().setName("queue").setDescription("Show the current music queue."),
        execute: async (interaction) => musicService.showQueue(interaction)
    },
    {
        data: new SlashCommandBuilder().setName("nowplaying").setDescription("Show the current track."),
        execute: async (interaction) => musicService.nowPlaying(interaction)
    },
    {
        data: new SlashCommandBuilder()
            .setName("remind")
            .setDescription("Create a reminder.")
            .addIntegerOption((option) => option
            .setName("minutes")
            .setDescription("How many minutes from now.")
            .setMinValue(1)
            .setMaxValue(10080)
            .setRequired(true))
            .addStringOption((option) => option
            .setName("message")
            .setDescription("Reminder text.")
            .setRequired(true)
            .setMaxLength(1000)),
        execute: async (interaction) => reminderService.createReminder(interaction)
    },
    {
        data: new SlashCommandBuilder().setName("reminders").setDescription("List your pending reminders."),
        execute: async (interaction) => reminderService.listReminders(interaction)
    }
];

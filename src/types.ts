import type { ChatInputCommandInteraction, SlashCommandBuilder, SlashCommandOptionsOnlyBuilder } from "discord.js";

export type BotCommand = {
  data: SlashCommandBuilder | SlashCommandOptionsOnlyBuilder;
  execute: (interaction: ChatInputCommandInteraction) => Promise<void>;
};

export type QueuedTrack = {
  title: string;
  requestedBy: string;
  source: string;
  webpageUrl: string;
};

export type StoredReminder = {
  id: string;
  userId: string;
  channelId: string;
  guildId: string | null;
  message: string;
  dueAt: string;
  createdAt: string;
};

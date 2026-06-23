import { Client, GatewayIntentBits } from "discord.js";
import { config } from "./config.js";
import { commands } from "./commands/index.js";
import { reminderService } from "./services/reminderService.js";
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates
    ]
});
const commandMap = new Map(commands.map((command) => [command.data.name, command]));
client.once("clientReady", async () => {
    console.log(`Logged in as ${client.user?.tag ?? "unknown bot"}.`);
    await reminderService.start(client);
});
client.on("interactionCreate", async (interaction) => {
    if (!interaction.isChatInputCommand()) {
        return;
    }
    const command = commandMap.get(interaction.commandName);
    if (!command) {
        await interaction.reply({ content: "Unknown command.", ephemeral: true });
        return;
    }
    try {
        await command.execute(interaction);
    }
    catch (error) {
        console.error(error);
        const content = "Something went wrong while running that command.";
        if (interaction.deferred || interaction.replied) {
            await interaction.followUp({ content, ephemeral: true });
        }
        else {
            await interaction.reply({ content, ephemeral: true });
        }
    }
});
await client.login(config.discordToken);

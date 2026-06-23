import { spawn } from "node:child_process";
import { AudioPlayerStatus, createAudioPlayer, createAudioResource, demuxProbe, entersState, getVoiceConnection, joinVoiceChannel, NoSubscriberBehavior, VoiceConnectionDisconnectReason, VoiceConnectionStatus } from "@discordjs/voice";
import { GuildMember, PermissionFlagsBits } from "discord.js";
import { config } from "../config.js";
class MusicService {
    states = new Map();
    async play(interaction) {
        if (!interaction.guildId || !interaction.guild) {
            await interaction.reply({ content: "Music commands can only be used inside a server.", ephemeral: true });
            return;
        }
        const voiceChannel = this.getVoiceChannel(interaction);
        if (!voiceChannel) {
            await interaction.reply({ content: "Join a voice channel first.", ephemeral: true });
            return;
        }
        const botMember = interaction.guild.members.me ?? await interaction.guild.members.fetchMe();
        const botPermissions = voiceChannel.permissionsFor(botMember);
        if (!botPermissions?.has(PermissionFlagsBits.Connect)) {
            await interaction.reply({ content: "I need the `Connect` permission for your voice channel.", ephemeral: true });
            return;
        }
        if (!botPermissions.has(PermissionFlagsBits.Speak)) {
            await interaction.reply({ content: "I need the `Speak` permission for your voice channel.", ephemeral: true });
            return;
        }
        await interaction.deferReply();
        const query = interaction.options.getString("query", false);
        if (!query) {
            console.warn("Play command was received without query option:", interaction.options.data);
            await interaction.editReply("Missing the `query` option. Run `npm.cmd run deploy:commands`, then try `/play query:<YouTube URL or search text>` again.");
            return;
        }
        let track;
        try {
            track = await this.resolveTrack(query, interaction.user.tag);
        }
        catch (error) {
            console.error(error);
            await interaction.editReply(this.toUserFacingPlaybackError(error));
            return;
        }
        const state = this.getState(interaction.guildId);
        try {
            await this.ensureConnection(state, voiceChannel);
        }
        catch (error) {
            this.logConnectionError(error);
            await interaction.editReply(this.toUserFacingConnectionError(error));
            return;
        }
        state.queue.push(track);
        if (!state.currentTrack) {
            void this.playNext(interaction.guildId);
            await interaction.editReply(`Now playing: **${track.title}**`);
            return;
        }
        await interaction.editReply(`Queued: **${track.title}**`);
    }
    async skip(interaction) {
        const state = this.getExistingState(interaction);
        if (!state?.currentTrack) {
            await interaction.reply({ content: "Nothing is playing right now.", ephemeral: true });
            return;
        }
        state.currentProcess?.kill("SIGKILL");
        state.player.stop(true);
        await interaction.reply("Skipped the current track.");
    }
    async stop(interaction) {
        const state = this.getExistingState(interaction);
        if (!state) {
            await interaction.reply({ content: "Nothing is playing right now.", ephemeral: true });
            return;
        }
        state.queue = [];
        state.currentTrack = null;
        state.currentProcess?.kill("SIGKILL");
        state.currentProcess = null;
        state.player.stop(true);
        state.connection?.destroy();
        state.connection = null;
        this.clearIdleTimeout(state);
        await interaction.reply("Stopped playback and cleared the queue.");
    }
    async pause(interaction) {
        const state = this.getExistingState(interaction);
        if (!state?.currentTrack) {
            await interaction.reply({ content: "Nothing is playing right now.", ephemeral: true });
            return;
        }
        state.player.pause();
        await interaction.reply("Paused playback.");
    }
    async resume(interaction) {
        const state = this.getExistingState(interaction);
        if (!state?.currentTrack) {
            await interaction.reply({ content: "Nothing is playing right now.", ephemeral: true });
            return;
        }
        state.player.unpause();
        await interaction.reply("Resumed playback.");
    }
    async showQueue(interaction) {
        const state = this.getExistingState(interaction);
        if (!state || (!state.currentTrack && state.queue.length === 0)) {
            await interaction.reply({ content: "The queue is empty.", ephemeral: true });
            return;
        }
        const current = state.currentTrack ? `Now: **${state.currentTrack.title}**\n` : "";
        const queued = state.queue
            .slice(0, 10)
            .map((track, index) => `${index + 1}. ${track.title}`)
            .join("\n");
        await interaction.reply(`${current}${queued || "No tracks waiting."}`);
    }
    async nowPlaying(interaction) {
        const state = this.getExistingState(interaction);
        if (!state?.currentTrack) {
            await interaction.reply({ content: "Nothing is playing right now.", ephemeral: true });
            return;
        }
        await interaction.reply(`Now playing: **${state.currentTrack.title}**\n${state.currentTrack.webpageUrl}`);
    }
    getState(guildId) {
        const existing = this.states.get(guildId);
        if (existing) {
            return existing;
        }
        const player = createAudioPlayer({
            behaviors: {
                noSubscriber: NoSubscriberBehavior.Play
            }
        });
        const state = {
            connection: null,
            player,
            queue: [],
            currentTrack: null,
            currentProcess: null,
            idleTimeout: null
        };
        player.on(AudioPlayerStatus.Idle, () => {
            state.currentProcess?.kill("SIGKILL");
            state.currentProcess = null;
            state.currentTrack = null;
            void this.playNext(guildId);
        });
        player.on("error", (error) => {
            console.error("Audio player error:", error);
            state.currentProcess?.kill("SIGKILL");
            state.currentProcess = null;
            state.currentTrack = null;
            void this.playNext(guildId);
        });
        this.states.set(guildId, state);
        return state;
    }
    getExistingState(interaction) {
        if (!interaction.guildId) {
            return null;
        }
        return this.states.get(interaction.guildId) ?? null;
    }
    async ensureConnection(state, voiceChannel) {
        this.clearIdleTimeout(state);
        const existingConnection = getVoiceConnection(voiceChannel.guild.id);
        if (existingConnection) {
            state.connection = existingConnection;
            existingConnection.subscribe(state.player);
            return;
        }
        const connection = joinVoiceChannel({
            channelId: voiceChannel.id,
            guildId: voiceChannel.guild.id,
            adapterCreator: voiceChannel.guild.voiceAdapterCreator,
            selfDeaf: true
        });
        this.attachConnectionDiagnostics(connection, voiceChannel);
        try {
            await entersState(connection, VoiceConnectionStatus.Ready, 45_000);
            connection.subscribe(state.player);
            state.connection = connection;
        }
        catch (error) {
            connection.destroy();
            state.connection = null;
            throw error;
        }
    }
    async playNext(guildId) {
        const state = this.states.get(guildId);
        if (!state) {
            return;
        }
        const nextTrack = state.queue.shift();
        if (!nextTrack) {
            this.scheduleIdleDisconnect(state);
            return;
        }
        state.currentTrack = nextTrack;
        try {
            const ytDlp = spawn(config.ytDlpPath, [
                "--no-playlist",
                "--quiet",
                "--no-warnings",
                "--format",
                "bestaudio[ext=webm][acodec=opus]/bestaudio/best",
                "--output",
                "-",
                nextTrack.source
            ]);
            state.currentProcess = ytDlp;
            ytDlp.stderr.on("data", (chunk) => {
                const message = chunk.toString().trim();
                if (message) {
                    console.error(`yt-dlp: ${message}`);
                }
            });
            const probe = await demuxProbe(ytDlp.stdout);
            const resource = createAudioResource(probe.stream, {
                inputType: probe.type,
                metadata: nextTrack
            });
            state.player.play(resource);
        }
        catch (error) {
            console.error(`Failed to play ${nextTrack.webpageUrl}:`, error);
            state.currentProcess?.kill("SIGKILL");
            state.currentProcess = null;
            state.currentTrack = null;
            await this.playNext(guildId);
        }
    }
    attachConnectionDiagnostics(connection, voiceChannel) {
        connection.on("stateChange", (oldState, newState) => {
            console.log(`Voice connection ${voiceChannel.guild.name}/${voiceChannel.name}: ${oldState.status} -> ${newState.status}`);
        });
        connection.on("debug", (message) => {
            console.debug(`Voice debug ${voiceChannel.guild.name}/${voiceChannel.name}: ${message}`);
        });
        connection.on(VoiceConnectionStatus.Disconnected, async (_oldState, newState) => {
            const reason = newState.reason;
            const reasonName = typeof reason === "number"
                ? VoiceConnectionDisconnectReason[reason] ?? String(reason)
                : String(reason);
            console.warn(`Voice connection disconnected from ${voiceChannel.name}. Reason: ${reasonName}`);
        });
    }
    async resolveTrack(query, requestedBy) {
        const source = this.isLikelyUrl(query) ? query : `ytsearch1:${query}`;
        const metadata = await this.runYtDlpJson(source);
        return {
            title: metadata.title ?? query,
            requestedBy,
            source: metadata.webpage_url ?? source,
            webpageUrl: metadata.webpage_url ?? query
        };
    }
    runYtDlpJson(source) {
        return new Promise((resolve, reject) => {
            const child = spawn(config.ytDlpPath, [
                "--dump-single-json",
                "--no-playlist",
                "--quiet",
                "--no-warnings",
                source
            ]);
            let stdout = "";
            let stderr = "";
            child.stdout.on("data", (chunk) => {
                stdout += chunk.toString();
            });
            child.stderr.on("data", (chunk) => {
                stderr += chunk.toString();
            });
            child.on("error", (error) => {
                const nodeError = error;
                if (nodeError.code === "ENOENT") {
                    reject(new Error(`yt-dlp was not found at "${config.ytDlpPath}". Install yt-dlp or set YT_DLP_PATH in .env.`));
                    return;
                }
                reject(error);
            });
            child.on("close", (code) => {
                if (code !== 0) {
                    reject(new Error(stderr.trim() || `yt-dlp exited with code ${code}`));
                    return;
                }
                try {
                    resolve(JSON.parse(stdout));
                }
                catch (error) {
                    reject(error);
                }
            });
        });
    }
    getVoiceChannel(interaction) {
        if (!(interaction.member instanceof GuildMember)) {
            return null;
        }
        return interaction.member.voice.channel;
    }
    scheduleIdleDisconnect(state) {
        this.clearIdleTimeout(state);
        state.idleTimeout = setTimeout(() => {
            state.connection?.destroy();
            state.connection = null;
        }, config.leaveAfterIdleMs);
    }
    clearIdleTimeout(state) {
        if (state.idleTimeout) {
            clearTimeout(state.idleTimeout);
            state.idleTimeout = null;
        }
    }
    isLikelyUrl(value) {
        try {
            new URL(value);
            return true;
        }
        catch {
            return false;
        }
    }
    toUserFacingPlaybackError(error) {
        const message = error instanceof Error ? error.message : String(error);
        if (message.includes("yt-dlp was not found")) {
            return "I could not find `yt-dlp`. Install it with `winget install yt-dlp.yt-dlp`, restart the terminal, then run the bot again.";
        }
        return `I could not load that track: ${message}`;
    }
    toUserFacingConnectionError(error) {
        const message = error instanceof Error ? error.message : String(error);
        if (message.includes("ABORT_ERR") || message.includes("aborted")) {
            return "I could not finish the Discord voice handshake before it timed out. If permissions are already OK, check that your network/firewall allows outbound UDP traffic to Discord voice servers, then try another voice channel or server region.";
        }
        return `I could not connect to the voice channel: ${message}`;
    }
    logConnectionError(error) {
        const message = error instanceof Error ? error.message : String(error);
        if (message.includes("ABORT_ERR") || message.includes("aborted")) {
            console.warn("Discord voice connection timed out before reaching Ready.");
            return;
        }
        console.error(error);
    }
}
export const musicService = new MusicService();

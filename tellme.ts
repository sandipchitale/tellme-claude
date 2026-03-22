import { execSync } from 'child_process';
import { readFileSync } from 'fs';
import { spawn } from 'child_process';

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const TTS_COMMAND = process.env.TTS_COMMAND || (process.platform === 'darwin' ? '/usr/bin/say' : '/usr/bin/espeak');
const TSS_SPEED_FLAGS = (TTS_COMMAND === '/usr/bin/espeak') ? ['-s', '160'] : [];

async function readStdin(): Promise<string> {
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) {
        chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks).toString('utf-8');
}

async function readJsonStdin<T>(): Promise<T> {
    const stdin = await readStdin();
    return JSON.parse(stdin);
}

async function safeExecute(fn: () => Promise<void>): Promise<void> {
    try {
        await fn();
    } catch (error) {
        console.error('Error executing hook:', error);
        process.exit(1);
    }
}

interface ContentBlock {
    type: string;
    text?: string;
}

interface AssistantEntry {
    type: "assistant";
    message: {
        role: "assistant";
        content: ContentBlock[];
    };
    timestamp: string;
    uuid: string;
}

function getLastUserPrompt(transcriptPath: string): string | undefined {
    const lines = readFileSync(transcriptPath, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line));

    const lastAssistant = [...lines]
        .reverse()
        .find((entry) => entry.type === "user") as AssistantEntry | undefined;

    const content = lastAssistant?.message?.content;
    if (!content) return undefined;
    if (typeof content === "string") return content;
    if (Array.isArray(content)) {
        return content
            .filter((block) => block.type === "text")
            .map((block) => block.text)
            .join("");
    }
    return undefined;
}

function getLastAssistantResponse(transcriptPath: string): string | undefined {
    const lines = readFileSync(transcriptPath, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line));

    const lastAssistant = [...lines]
        .reverse()
        .find((entry) => entry.type === "assistant") as AssistantEntry | undefined;

    const content = lastAssistant?.message?.content;
    if (!content) return undefined;
    if (typeof content === "string") return content;
    if (Array.isArray(content)) {
        return content
            .filter((block) => block.type === "text")
            .map((block) => block.text)
            .join("");
    }
    return undefined;
}


await (async () => {
    const json = await readJsonStdin<any>();
    const hookName = json.hook_event_name;
    try {
        switch (hookName) {
            case 'UserPromptSubmit':
                await safeExecute(async () => {
                        let prompt: string = json.prompt;
                        if (prompt && prompt.startsWith('.')) {
                            prompt = prompt.substring(1);
                            try {
                                let youSaid;
                                if (prompt.startsWith('.')) {
                                    youSaid = prompt.substring(1).trim();
                                } else {
                                    if (process.platform === 'darwin') {
                                        const script = `
tell application "System Events"
    activate
end tell
set theResult to display dialog "Wassup? (try dictation)" default answer "${prompt || 'tell me'}  
" buttons {"Cancel", "GO"} default button "GO" with title "Yo"
return text returned of theResult`;
                                        youSaid = execSync('osascript', { input: script }).toString().trim();
                                    } else {
                                        youSaid = execSync(`java "${import.meta.dirname}/scripts/tellme.java" "${prompt}"`).toString().trim();
                                    }
                                }
                                if (youSaid) {
                                    let say = spawn(TTS_COMMAND, [...TSS_SPEED_FLAGS, `You said: ${youSaid}.`], { stdio: 'ignore', detached: true });
                                    process.stdout.write(`Prompt: ${youSaid}`);
                                    process.exit(0);
                                } else {
                                    process.exit(2);
                                }
                            } catch (error) {
                                process.stdout.write(JSON.stringify(
                                    {
                                        "decision": "block",
                                        "reason": "Cancelled."
                                    }
                                ));
                            }
                        }
                    });
                break;
            case 'Stop':
                await safeExecute(async () => {
                        await delay(500);
                        const prompt = getLastUserPrompt(json.transcript_path);
                        let spokenPrompt = prompt && prompt.startsWith('.');
                        if (spokenPrompt || prompt?.endsWith('..')) {
                            const response = getLastAssistantResponse(json.transcript_path);
                            if (response) {
                                let say = spawn(TTS_COMMAND, [...TSS_SPEED_FLAGS, `I say: ${response}`], { stdio: 'ignore', detached: true });
                                say.unref();
                            }
                        }
                        process.exit(0);
                });
                break;

            default:
                console.error(`Unknown hook: ${hookName}`);
                process.exit(1);
        }
    } catch (error) {
        console.error('Error executing hook:', error);
        process.exit(1);
    }
    process.exit(0);
})();

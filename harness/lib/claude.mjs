import { settings } from './config.mjs';
import { runCommand } from './shell.mjs';

const allowedTools = ['Read', 'Edit', 'Write', 'Glob', 'Grep', 'Skill', 'Task', 'Agent', 'Bash(npm:*)', 'Bash(npx:*)', 'Bash(node:*)', 'Bash(git:*)', 'Bash(ls:*)', 'Bash(cat:*)'];

export function buildClaudeArgs(prompt) {
  return [
    '-p',
    prompt,
    '--output-format',
    'stream-json',
    '--verbose',
    '--model',
    settings.model,
    '--max-turns',
    String(settings.maxTurns),
    '--permission-mode',
    'acceptEdits',
    '--allowedTools',
    allowedTools.join(','),
    '--setting-sources',
    'project',
    '--strict-mcp-config',
    '--mcp-config',
    '{"mcpServers":{}}'
  ];
}

export async function runClaude(appPath, prompt, timeoutMs = settings.runTimeoutMs) {
  const startedAt = Date.now();
  const result = await runCommand(settings.claudeBin, buildClaudeArgs(prompt), { cwd: appPath, timeoutMs });
  return { ...result, wallMs: Date.now() - startedAt };
}

function parseEvents(transcript) {
  const events = [];
  for (const line of transcript.split('\n')) {
    if (!line.trim()) continue;
    try {
      events.push(JSON.parse(line));
    } catch {
      continue;
    }
  }
  return events;
}

function collectToolUses(events) {
  const uses = [];
  for (const event of events) {
    if (event.type !== 'assistant') continue;
    for (const block of event.message?.content ?? []) {
      if (block.type === 'tool_use') uses.push({ name: block.name, input: block.input ?? {} });
    }
  }
  return uses;
}

export function parseTranscript(transcript) {
  const events = parseEvents(transcript);
  const final = [...events].reverse().find((event) => event.type === 'result');
  const toolUses = collectToolUses(events);
  const skillCalls = toolUses.filter((use) => use.name === 'Skill').map((use) => use.input.skill ?? use.input.command ?? 'unknown');
  const subagentCalls = toolUses
    .filter((use) => use.name === 'Task' || use.name === 'Agent')
    .map((use) => use.input.subagent_type ?? 'unknown');
  return {
    hasResult: Boolean(final),
    isError: final?.is_error ?? true,
    resultText: typeof final?.result === 'string' ? final.result : '',
    costUsd: final?.total_cost_usd ?? null,
    numTurns: final?.num_turns ?? null,
    apiMs: final?.duration_api_ms ?? null,
    usage: final?.usage ?? null,
    toolUseCount: toolUses.length,
    skillCalls,
    subagentCalls
  };
}

export function isLimitError(parsed, stderr) {
  const text = `${parsed.resultText} ${stderr}`;
  return /usage limit|rate limit|limit reached|hit your .{0,20}limit|too many requests|overloaded|quota/i.test(text);
}

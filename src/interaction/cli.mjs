import readline from 'node:readline';
import { loadDotEnv } from '../core/dotenv.mjs';
import { loadConfig } from '../core/config.mjs';

// 先读取项目根 .env，再由 loadConfig 统一取环境变量。
loadDotEnv();
import { LlmClient } from '../llm/client.mjs';
import { ToolRegistry } from '../tools/registry.mjs';
import { webSearchTool } from '../tools/web-search.mjs';
import { webFetchTool } from '../tools/web-fetch.mjs';
import { Session } from '../session/session.mjs';
import { buildSystemPrompt } from '../system-prompt/index.mjs';
import { Scope } from '../core/scope.mjs';
import { AgentLoop } from '../core/agent-loop.mjs';
import { Agent } from '../core/agent.mjs';
import { renderBanner } from './banner.mjs';
import { formatMs } from '../utils/format.mjs';
import { displayHomePath } from '../utils/search.mjs';

const c = {
  reset: '\x1b[0m',
  gray: '\x1b[90m',
  yellow: '\x1b[33m',
  green: '\x1b[32m',
  cyan: '\x1b[36m',
  blue: '\x1b[34m',
  red: '\x1b[31m',
};

function createHooks() {
  return {
    onToolStart({ name, args }) {
      const argStr = JSON.stringify(args ?? {});
      console.log(
        `${c.yellow}●${c.reset} ${c.cyan}${name}${c.reset} ${c.gray}${argStr}${c.reset}`,
      );
    },
    onToolEnd({ name, ms }) {
      console.log(
        `${c.green}●${c.reset} ${c.green}> ${name} · ${formatMs(ms)}${c.reset}`,
      );
    },
    onFinal(text) {
      if (text && text.trim()) {
        console.log(`${c.gray}●${c.reset} ${text}`);
      }
      console.log(`${c.gray}本轮完成${c.reset}`);
    },
  };
}

/** 组装运行时：配置、模型、工具、会话、循环与 agent。 */
function buildRuntime() {
  const config = loadConfig();

  const registry = new ToolRegistry();
  registry.register(webSearchTool);
  registry.register(webFetchTool);

  const llm = new LlmClient(config);
  const session = new Session();
  const systemPrompt = buildSystemPrompt();
  const hooks = createHooks();

  new Scope({ config, llm, registry, session, systemPrompt });

  const loop = new AgentLoop({
    llm,
    registry,
    session,
    config,
    systemPrompt,
    hooks,
  });
  const agent = new Agent({ loop });

  return { agent, config, llm, session, registry, hooks };
}

function printHelp() {
  console.log(`${c.cyan}可用命令：${c.reset}`);
  console.log('  /help   显示本帮助');
  console.log('  /tools  列出已注册的工具');
  console.log('  /exit   退出程序');
  console.log(`${c.gray}直接输入问题即可开始对话；Ctrl+C 退出。${c.reset}`);
}

/** 非交互模式：跑一轮问答后退出，便于脚本化验证与截图。 */
async function runHeadless(question) {
  const { agent, config, llm, session } = buildRuntime();
  console.log(renderBanner());
  console.log(`${c.cyan}agent-harness${c.reset}`);
  console.log(`${c.gray}${config.model} · ${llm.ready ? '就绪' : '未配置 Key'}${c.reset}`);
  console.log(`${c.gray}> trace: ${displayHomePath(session.logPath)}${c.reset}`);
  console.log(`${c.blue}> ${c.reset}${question}`);
  try {
    await agent.chat(question);
  } catch (err) {
    console.log(`${c.red}✖ ${err.message}${c.reset}`);
    process.exitCode = 1;
  }
}

/** 交互式终端聊天。 */
function runInteractive() {
  const { agent, config, llm, session, registry } = buildRuntime();
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  let eof = false;
  rl.on('close', () => {
    eof = true;
  });

  const ask = (q) =>
    new Promise((resolve) => {
      if (rl.closed) return resolve(null);
      rl.question(q, (ans) => resolve(ans));
    });

  console.log(renderBanner());
  console.log(`${c.cyan}agent-harness${c.reset}`);
  console.log(`${c.gray}/help 帮助 · Esc 取消 · Ctrl+C 取消或退出${c.reset}`);
  if (!llm.ready) {
    console.log(
      `${c.gray}提示：尚未配置 DSH_API_KEY，可先用 /tools 查看工具；填入 Key 后即可发起真实对话。${c.reset}`,
    );
  }
  console.log();

  const statusLine = () => {
    const ready = llm.ready ? '就绪' : '未配置 Key';
    console.log(`${c.gray}${config.model} · ${ready} · 待处理 0${c.reset}`);
    console.log(`${c.gray}> trace: ${displayHomePath(session.logPath)}${c.reset}`);
  };

  rl.on('SIGINT', () => {
    console.log('\n再见。');
    rl.close();
    process.exit(0);
  });

  (async () => {
    let running = true;
    while (running && !eof) {
      statusLine();
      const raw = await ask(`${c.blue}> ${c.reset}`);
      if (raw == null) {
        running = false;
        break;
      }
      const input = raw.trim();
      if (!input) continue;

      if (input === '/exit' || input === '/quit') {
        running = false;
        break;
      }
      if (input === '/help') {
        printHelp();
        continue;
      }
      if (input === '/tools') {
        for (const name of registry.names()) {
          console.log(`  - ${name}`);
        }
        continue;
      }

      try {
        await agent.chat(input);
      } catch (err) {
        console.log(`${c.red}✖ ${err.message}${c.reset}`);
      }
      console.log();
    }
    rl.close();
    process.exit(0);
  })();
}

function main() {
  const question = process.argv.slice(2).join(' ').trim();
  if (question) {
    runHeadless(question);
  } else {
    runInteractive();
  }
}

main();

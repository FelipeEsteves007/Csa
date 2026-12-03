#!/usr/bin/env node
// Hooks do projeto Casa Móveis e Colchões.
// Uso: node .claude/hooks/guard.mjs <modo>   (recebe o JSON do hook no stdin)
//
// Modos do projeto (.claude/settings.json):
//   bash         PreToolUse Bash       — git global, commit, push, vercel, deps novas, rm perigoso
//   files        PreToolUse Read|Edit|Write — bloqueia arquivos de segredo
//   content      PostToolUse Edit|Write — regras da Constitution em src/
//   session      SessionStart          — resumo do estado do projeto
// Modos por agente (frontmatter de .claude/agents/*.md):
//   dev-write    só src/, public/ e configs (nunca package.json)
//   dev-stop     roda npm run verify antes do dev encerrar
//   qa-write     só tests/ e vitest.config.ts
//   review-bash  só comandos de leitura
//   deploy-bash  só deploy/inspeção, nada de git de escrita ou vercel env/pull

import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const mode = process.argv[2] ?? '';
let input = {};
try {
  const raw = readFileSync(0, 'utf8');
  input = raw.trim() ? JSON.parse(raw) : {};
} catch {
  input = {};
}

const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const ti = input.tool_input ?? {};
const cmd = String(ti.command ?? '');
const filePath = String(ti.file_path ?? ti.notebook_path ?? '');
const rel = filePath
  ? path.relative(root, path.resolve(root, filePath)).split(path.sep).join('/')
  : '';
const outsideProject = rel.startsWith('..') || path.isAbsolute(rel);

function emit(obj) {
  process.stdout.write(JSON.stringify(obj));
  process.exit(0);
}
function decide(decision, reason) {
  emit({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: decision,
      permissionDecisionReason: reason,
    },
  });
}
const deny = (r) => decide('deny', r);
const ask = (r) => decide('ask', r);
const ok = () => process.exit(0);

// Divide um comando de shell em segmentos (&&, ||, ;, |, quebra de linha).
function segments(c) {
  return c
    .split(/&&|\|\||;|\||\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}
function tokens(s) {
  return s.match(/"[^"]*"|'[^']*'|\S+/g) ?? [];
}

// ---------------------------------------------------------------- bash (projeto)
function checkBash(c) {
  // Branch "efetiva": um checkout/switch anterior no MESMO comando muda a branch
  // em que o commit/merge seguinte vai rodar (o hook roda antes do comando).
  let effectiveBranch = null;
  for (const seg of segments(c)) {
    const t = tokens(seg);
    const bin = path.basename(t[0] ?? '').replace(/\.(exe|cmd)$/i, '');

    if (bin === 'git') {
      const sub = t.find((x, i) => i > 0 && !x.startsWith('-') && t[i - 1] !== '-c' && t[i - 1] !== '-C');
      if (sub === 'checkout' || sub === 'switch') {
        const rest = t.slice(t.indexOf(sub) + 1).filter((x) => !['-q', '--quiet', '-b', '-B', '-c', '-C', '--create'].includes(x));
        if (rest.length === 1 && !rest[0].startsWith('-')) effectiveBranch = rest[0];
      }
      if (sub === 'config' && t.some((x) => x === '--global' || x === '--system')) {
        const afterConfig = t.slice(t.indexOf('config') + 1);
        const positional = afterConfig.filter((x) => !x.startsWith('-'));
        const writeFlag = afterConfig.some((x) => /^--(unset|unset-all|add|replace-all|rename-section|remove-section|edit)$|^-e$/.test(x));
        const readOnly =
          afterConfig.some((x) => ['--get', '--get-all', '--get-regexp', '--list', '-l', '--show-origin'].includes(x)) ||
          (positional.length === 1 && !writeFlag);
        if (!readOnly)
          deny('Proibido alterar a configuração GLOBAL/SYSTEM do git nesta máquina (pertence a outro usuário). Se precisar de identidade, use só a config local do repositório e apenas se o usuário pedir.');
      }
      if (sub === 'commit' || sub === 'merge') {
        // Commits/merges são permitidos SOMENTE com identidade LOCAL do repositório definida
        // e diferente da identidade global desta máquina (que pertence a outra pessoa).
        const q = (args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout?.trim() ?? '';
        const localName = q(['config', '--local', 'user.name']);
        const localEmail = q(['config', '--local', 'user.email']);
        const globalEmail = q(['config', '--global', 'user.email']);
        if (!localName || !localEmail || (globalEmail && localEmail === globalEmail))
          deny(`git ${sub} bloqueado: o repositório não tem identidade LOCAL do usuário do projeto (sem ela o commit sairia com a identidade global desta máquina, que é de outra pessoa). Configure com "git config user.name/user.email" (sem --global) e tente de novo.`);
        if (t.some((x) => x === '--amend') || t.some((x) => x === '--no-verify'))
          ask(`git ${sub} com --amend/--no-verify: confirme.`);
        // main e producao só recebem commits já testados pelo CI numa branch de trabalho.
        const branch = effectiveBranch ?? q(['branch', '--show-current']);
        if (PROTECTED.includes(branch)) {
          if (sub === 'commit')
            deny(`Commit direto em "${branch}" é proibido: trabalhe numa branch feat/T0XX-* ou chore/*, faça push dela e espere o CI ficar verde.`);
          if (sub === 'merge' && !t.includes('--ff-only'))
            deny(`Em "${branch}" só "git merge --ff-only <branch>": a ${branch} deve apontar exatamente para o commit que o CI já testou (um merge commit novo nunca passou pelo CI).`);
        }
      }
      if (sub === 'push') {
        if (t.some((x) => x === '--force' || x === '-f' || x.startsWith('--force-with-lease')))
          deny('push --force é proibido neste projeto.');
        if (t.some((x) => /(^|:)producao$/.test(x)))
          ask('PUSH PARA PRODUÇÃO: a branch producao publica o site na Vercel. Só com "sim" explícito do usuário nesta conversa (DA-17). Confirme.');
        ask('Push para o GitHub: confirme que quer enviar agora (o usuário escolhe a conta na tela do git).');
      }
      if (sub === 'reset' && t.includes('--hard'))
        ask('git reset --hard descarta mudanças locais. Confirme.');
    }

    const isVercel = bin === 'vercel' || (bin === 'npx' && /^vercel(@|$)/.test(t[1] ?? ''));
    if (isVercel) {
      const args = bin === 'npx' ? t.slice(2) : t.slice(1);
      const sub = args.find((x) => !x.startsWith('-')) ?? 'deploy';
      if (['login', 'logout', 'switch', 'teams', 'team', 'billing'].includes(sub))
        deny(`"vercel ${sub}" envolve conta/credenciais: peça ao usuário para rodar no próprio terminal.`);
      if (['env', 'secrets', 'pull', 'domains', 'domain', 'dns', 'certs', 'alias', 'remove', 'rm', 'project', 'projects'].includes(sub))
        deny(`"vercel ${sub}" mexe em segredos, domínio (DA-8) ou remove recursos — fora do escopo dos agentes. Peça ao usuário.`);
      if (args.includes('--prod') || args.includes('--production') || sub === 'promote')
        ask('Deploy de PRODUÇÃO na Vercel. Só prossiga se o usuário aprovou explicitamente nesta conversa (DA-5 bloqueia produção enquanto houver PENDENTE em lojas).');
    }

    if (['npm', 'pnpm', 'yarn'].includes(bin)) {
      const sub = t[1];
      if (['install', 'i', 'add', 'in'].includes(sub)) {
        const pkgs = t.slice(2).filter((x) => !x.startsWith('-'));
        if (pkgs.length)
          ask(`Instalar dependência nova (${pkgs.join(', ')}). A Constitution pede aprovação para dependências fora do SPEC. Confirme.`);
      }
    }

    if (bin === 'rm' && t.some((x) => /^-\w*r/i.test(x))) {
      const protectedTargets = ['/', '~', '.', './', '..', '*', 'src', 'tests', 'specs', '.claude', '.git', 'public'];
      const targets = t.slice(1).filter((x) => !x.startsWith('-')).map((x) => x.replace(/^["']|["']$/g, '').replace(/\/+$/, '') || '/');
      const hit = targets.find((x) => protectedTargets.includes(x) || protectedTargets.includes(x + '/'));
      if (hit) deny(`rm recursivo em "${hit}" é proibido (código-fonte, testes ou specs).`);
    }
  }
  ok();
}

// ---------------------------------------------------------------- arquivos de segredo
const SECRET_PATTERNS = [
  /(^|\/)\.env$/,
  /(^|\/)\.env\.(?!example$)[^/]+$/,
  /\.(pem|key|crt|cer|p12|pfx|keystore|jks)$/i,
  /(^|\/)\.npmrc$/,
  /(^|\/)\.netrc$/,
  /(^|\/)\.vercel\//,
  /(^|\/)(credentials|service-account)[^/]*\.json$/i,
  /(^|\/)secrets\.[^/]+$/i,
  /(^|\/)id_(rsa|ed25519)[^/]*$/,
];
function checkFiles() {
  if (!rel) ok();
  const p = outsideProject ? filePath.split(path.sep).join('/') : rel;
  if (SECRET_PATTERNS.some((re) => re.test(p)))
    deny(`"${p}" é arquivo de segredo/credencial e está fora do contexto dos agentes. Se precisar de uma variável, use .env.example (sem valores reais) ou peça ao usuário.`);
  ok();
}

// ---------------------------------------------------------------- regras de conteúdo em src/
function checkContent() {
  if (!rel.startsWith('src/') || !existsSync(path.resolve(root, rel))) ok();
  let text = '';
  try {
    text = readFileSync(path.resolve(root, rel), 'utf8');
  } catch {
    ok();
  }
  const problems = [];
  const isSchema = /(^|\/)content(\.config|\/config)\.(ts|mjs|js)$/.test(rel);
  const isTokens = rel === 'src/styles/tokens.css';
  const inExperiments = rel.startsWith('src/components/experiments/');
  const isContentData = rel.startsWith('src/content/') || rel === 'src/data/site.ts';

  if (!isSchema && /\bpre[cç]os?\b|\bprices?\b|R\$\s?\d/i.test(text))
    problems.push('Menção a preço/R$ — o SPEC proíbe preços no site e nos dados (CA05/CA06).');
  if (/<form[\s>]/i.test(text))
    problems.push('<form> encontrado — não existe formulário de contato (CA09); o contato é só WhatsApp com escolha de loja.');
  if (/<input[\s>]/i.test(text))
    problems.push('<input> encontrado — confirme que não é um formulário de contato (CA09).');
  if (!isTokens && /\.(astro|css|scss)$/.test(rel) && /(^|[\s:(,])#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?([0-9a-fA-F]{2})?\b(?![\w-])/m.test(text.replace(/href=["'][^"']*["']/g, '')))
    problems.push('Cor hex fora de src/styles/tokens.css — use os tokens da paleta A2 (Art. IX / CA13).');
  if (!isTokens && /\.(astro|css|scss)$/.test(rel) && /\b(rgba?|hsla?)\(\s*\d/.test(text))
    problems.push('Cor rgb/hsl literal fora de tokens.css — use os tokens da paleta A2.');
  if (!inExperiments && /^(src\/components|src\/pages|src\/layouts)\//.test(rel) && /from\s+['"]gsap|import\s*\(\s*['"]gsap|from\s+['"]lenis/.test(text))
    problems.push('Componente importando GSAP/Lenis — animações são declaradas por data-anim e lidas por src/scripts/motion.ts (exceto experiments/).');
  if (rel.endsWith('.astro') && /<iframe[^>]*google\.[^>]*maps|<iframe[^>]*maps\.google/i.test(text))
    problems.push('iframe do Google Maps no markup — o mapa só pode ser injetado sob demanda (CA10), via src/scripts/lazy-map.ts.');
  if (!isContentData && /wa\.me\/\d|\b55\d{10,11}\b|instagram\.com\/[a-z0-9._]+/i.test(text))
    problems.push('Contato (WhatsApp/Instagram) hard-coded — dados de loja vêm de src/content/lojas ou src/data/site.ts (Art. VII).');

  if (problems.length)
    emit({
      decision: 'block',
      reason: `Revisão automática de ${rel}:\n- ${problems.join('\n- ')}\nCorrija ou, se for falso positivo, explique por quê.`,
    });
  ok();
}

// ---------------------------------------------------------------- resumo ao iniciar sessão
function session() {
  const lines = ['[Casa Móveis] Lembretes do projeto:'];
  try {
    const tasks = readFileSync(path.join(root, 'specs/tasks.md'), 'utf8');
    const open = [...tasks.matchAll(/^- \[ \] \*\*(T\d{3})/gm)].map((m) => m[1]);
    const done = [...tasks.matchAll(/^- \[x\] \*\*(T\d{3})/gim)].length;
    lines.push(`- Tarefas: ${done} concluídas, ${open.length} abertas. Primeiras abertas: ${open.slice(0, 3).join(', ') || '—'}.`);
  } catch {}
  try {
    const od = readFileSync(path.join(root, 'specs/open-decisions.md'), 'utf8');
    const rows = od.split('\n').filter((l) => /^\| \*\*DA-\d+\*\*/.test(l));
    const openDA = rows.filter((l) => {
      const cols = l.split('|').map((c) => c.trim());
      return !cols[7];
    }).map((l) => l.match(/DA-\d+/)[0]);
    lines.push(`- Decisões em aberto: ${openDA.join(', ') || 'nenhuma'}.`);
  } catch {}
  const hasGit = existsSync(path.join(root, '.git'));
  lines.push(hasGit ? '- Repositório git: sim.' : '- Repositório git: ainda não iniciado (o usuário vai criar no GitHub).');
  lines.push('- Git: trabalho em branch → push → CI verde → main avança por --ff-only. producao = site no ar (só com sim do usuário). Identidade LOCAL do repo; nunca alterar config global do git.');
  lines.push('- Orquestração: /lead. Verificação: npm run verify.');
  process.stdout.write(lines.join('\n'));
  process.exit(0);
}

// ---------------------------------------------------------------- escopo de escrita por agente
function writeScope(allowed, who) {
  if (!rel) ok();
  if (outsideProject || !allowed(rel))
    deny(`O agente ${who} não pode alterar "${rel || filePath}". Devolva ao lead o que precisa mudar nesse arquivo.`);
  ok();
}
const PROTECTED = ['main', 'producao']; // só recebem fast-forward de commit testado pelo CI
const DEV_CONFIGS = ['astro.config.mjs', 'tsconfig.json', '.env.example']; // package.json fica com o lead: dependência nova exige aprovação
const devAllowed = (p) => p.startsWith('src/') || p.startsWith('public/') || DEV_CONFIGS.includes(p);
const qaAllowed = (p) => p.startsWith('tests/') || p === 'vitest.config.ts';

// ---------------------------------------------------------------- dev: verificação ao encerrar
function devStop() {
  if (input.stop_hook_active) ok();
  const r = spawnSync('npm run verify', { cwd: root, shell: true, encoding: 'utf8', timeout: 280_000 });
  if (r.status === 0) ok();
  const outText = `${r.stdout ?? ''}\n${r.stderr ?? ''}`.trim().split('\n').slice(-40).join('\n');
  emit({
    decision: 'block',
    reason: `npm run verify falhou — corrija antes de encerrar (ou, se a tarefa está bloqueada, diga isso no relatório ao lead):\n${outText}`,
  });
}

// ---------------------------------------------------------------- review: só leitura
function reviewBash(c) {
  if (/(^|[^0-9&])>{1,2}(?!&)/.test(c.replace(/2>&1|2>\/dev\/null|>\/dev\/null/g, '')))
    deny('Review é somente leitura: redirecionamento para arquivo não é permitido.');
  for (const seg of segments(c)) {
    const t = tokens(seg);
    const bin = path.basename(t[0] ?? '').replace(/\.(exe|cmd)$/i, '');
    const sub = t[1] ?? '';
    const allowedBins = ['grep', 'rg', 'cat', 'head', 'tail', 'ls', 'wc', 'sort', 'uniq', 'echo', 'pwd', 'diff', 'cut', 'tr'];
    if (allowedBins.includes(bin)) continue;
    if (bin === 'find' && !t.some((x) => ['-delete', '-exec', '-execdir', '-ok', '-fprint'].includes(x))) continue;
    if (bin === 'git' && ['diff', 'status', 'log', 'show', 'ls-files', 'blame', 'grep', 'rev-parse'].includes(sub)) continue;
    if (bin === 'npm' && (sub === 'test' || (sub === 'run' && ['check', 'test'].includes(t[2] ?? '')))) continue;
    if (bin === 'npx' && ((sub === 'astro' && t[2] === 'check') || (sub === 'vitest' && t[2] === 'run'))) continue;
    deny(`Review é somente leitura: "${seg}" não está na lista de comandos permitidos.`);
  }
  ok();
}

// ---------------------------------------------------------------- deploy: limitado
function deployBash(c) {
  for (const seg of segments(c)) {
    const t = tokens(seg);
    const bin = path.basename(t[0] ?? '').replace(/\.(exe|cmd)$/i, '');
    const sub = t[1] ?? '';
    if (bin === 'git' && !['status', 'log', 'diff', 'show', 'rev-parse', 'remote', 'branch'].includes(sub))
      deny(`O agente deploy não executa "git ${sub}" (commit/push são do usuário).`);
    if (['rm', 'mv', 'cp', 'del', 'rmdir'].includes(bin))
      deny('O agente deploy não altera nem apaga arquivos.');
    if (bin === 'npm' && ['install', 'i', 'add', 'uninstall', 'remove', 'update', 'publish'].includes(sub))
      deny(`O agente deploy não roda "npm ${sub}".`);
  }
  checkBash(c);
}

switch (mode) {
  case 'bash': checkBash(cmd); break;
  case 'files': checkFiles(); break;
  case 'content': checkContent(); break;
  case 'session': session(); break;
  case 'dev-write': writeScope(devAllowed, 'dev'); break;
  case 'dev-stop': devStop(); break;
  case 'qa-write': writeScope(qaAllowed, 'qa'); break;
  case 'review-bash': reviewBash(cmd); break;
  case 'deploy-bash': deployBash(cmd); break;
  default: ok();
}

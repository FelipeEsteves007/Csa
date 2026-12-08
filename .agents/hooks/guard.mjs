#!/usr/bin/env node
// Hooks nativos do Antigravity para o projeto Casa Móveis e Colchões.
// Equivalente direto de .claude/hooks/guard.mjs, usando o contrato JSON (camelCase) do Antigravity.
// Uso: node hooks/guard.mjs <modo>   (recebe JSON do hook no stdin; responde JSON no stdout)
//
// Modos (.agents/hooks.json):
//   session  SessionStart  — injeta resumo do estado do projeto (tarefas, DAs e regras de git)
//   bash     PreToolUse    — bloqueia git global, commit/merge em main/producao, push --force, vercel, rm/Remove-Item perigoso; pede confirmação em push/deps
//   files    PreToolUse    — bloqueia leitura/edição de arquivos de segredo
//   content  PostToolUse   — revisa automaticamente regras da Constitution em src/

import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const mode = process.argv[2] ?? '';
let input = {};
try {
  const raw = readFileSync(0, 'utf8');
  input = raw.trim() ? JSON.parse(raw) : {};
} catch {
  input = {};
}

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const fallbackRoot = path.resolve(scriptDir, '../..');
const root = input.cwd || input.workspacePaths?.[0] || fallbackRoot;

const toolArgs = input.toolCall?.args ?? {};
const cmd = String(toolArgs.CommandLine ?? toolArgs.command ?? '');
const filePath = String(
  toolArgs.Path ??
    toolArgs.TargetFile ??
    toolArgs.AbsolutePath ??
    toolArgs.file_path ??
    ''
);
const rel = filePath
  ? path.relative(root, path.resolve(root, filePath)).split(path.sep).join('/')
  : '';
const outsideProject = rel.startsWith('..') || path.isAbsolute(rel);

const PROTECTED = ['main', 'producao'];

function emit(obj) {
  process.stdout.write(JSON.stringify(obj));
  process.exit(0);
}
const allowPre = () => emit({ decision: 'allow' });
const denyPre = (reason) => emit({ decision: 'deny', reason });
const askPre = (reason) => emit({ decision: 'force_ask', reason });
const okPost = () => emit({});

// Divide comandos de shell (PowerShell / Bash) em segmentos.
function segments(c) {
  return c
    .split(/&&|\|\||;|\||\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}
function tokens(s) {
  return s.match(/"[^"]*"|'[^']*'|\S+/g) ?? [];
}
function unquote(s) {
  return s.replace(/^["']|["']$/g, '');
}

// ---------------------------------------------------------------- bash (PreToolUse run_command)
function checkBash(c) {
  let effectiveBranch = null;

  for (const seg of segments(c)) {
    const t = tokens(seg);
    const binRaw = unquote(t[0] ?? '');
    const bin = path.basename(binRaw).replace(/\.(exe|cmd|bat|ps1)$/i, '').toLowerCase();

    if (bin === 'git') {
      const sub = t.find(
        (x, i) => i > 0 && !x.startsWith('-') && t[i - 1] !== '-c' && t[i - 1] !== '-C'
      );
      if (sub === 'checkout' || sub === 'switch') {
        const rest = t
          .slice(t.indexOf(sub) + 1)
          .filter((x) => !['-q', '--quiet', '-b', '-B', '-c', '-C', '--create'].includes(x));
        if (rest.length === 1 && !rest[0].startsWith('-')) effectiveBranch = unquote(rest[0]);
      }
      if (sub === 'config' && t.some((x) => x === '--global' || x === '--system')) {
        const afterConfig = t.slice(t.indexOf('config') + 1);
        const positional = afterConfig.filter((x) => !x.startsWith('-'));
        const writeFlag = afterConfig.some((x) =>
          /^--(unset|unset-all|add|replace-all|rename-section|remove-section|edit)$|^-e$/.test(x)
        );
        const readOnly =
          afterConfig.some((x) =>
            ['--get', '--get-all', '--get-regexp', '--list', '-l', '--show-origin'].includes(x)
          ) ||
          (positional.length === 1 && !writeFlag);
        if (!readOnly) {
          denyPre(
            'Proibido alterar a configuração GLOBAL/SYSTEM do git nesta máquina (pertence a outro usuário). Se precisar de identidade, use só a config local do repositório e apenas se o usuário pedir.'
          );
        }
      }
      if (sub === 'commit' || sub === 'merge') {
        const q = (args) =>
          spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout?.trim() ?? '';
        const localName = q(['config', '--local', 'user.name']);
        const localEmail = q(['config', '--local', 'user.email']);
        const globalEmail = q(['config', '--global', 'user.email']);
        if (!localName || !localEmail || (globalEmail && localEmail === globalEmail)) {
          denyPre(
            `git ${sub} bloqueado: o repositório não tem identidade LOCAL do usuário do projeto (sem ela o commit sairia com a identidade global desta máquina, que é de outra pessoa). Configure com "git config user.name/user.email" (sem --global) e tente de novo.`
          );
        }
        if (t.some((x) => x === '--amend' || x === '--no-verify')) {
          askPre(`git ${sub} com --amend/--no-verify: confirme.`);
        }
        const branch = effectiveBranch ?? q(['branch', '--show-current']);
        if (PROTECTED.includes(branch)) {
          if (sub === 'commit') {
            denyPre(
              `Commit direto em "${branch}" é proibido: trabalhe numa branch feat/T0XX-* ou chore/*, faça push dela e espere o CI ficar verde.`
            );
          }
          if (sub === 'merge' && !t.includes('--ff-only')) {
            denyPre(
              `Em "${branch}" só "git merge --ff-only <branch>": a ${branch} deve apontar exatamente para o commit que o CI já testou (um merge commit novo nunca passou pelo CI).`
            );
          }
        }
      }
      if (sub === 'push') {
        if (t.some((x) => x === '--force' || x === '-f' || x.startsWith('--force-with-lease'))) {
          denyPre('push --force é proibido neste projeto.');
        }
        if (t.some((x) => /(^|:)producao$/.test(unquote(x)))) {
          askPre(
            'PUSH PARA PRODUÇÃO: a branch producao publica o site na Vercel. Só com "sim" explícito do usuário nesta conversa (DA-17). Confirme.'
          );
        }
        askPre(
          'Push para o GitHub: confirme que quer enviar agora (o usuário escolhe a conta na tela do git).'
        );
      }
      if (sub === 'reset' && t.includes('--hard')) {
        askPre('git reset --hard descarta mudanças locais. Confirme.');
      }
    }

    const isVercel =
      bin === 'vercel' || (bin === 'npx' && /^vercel(@|$)/i.test(unquote(t[1] ?? '')));
    if (isVercel) {
      const args = bin === 'npx' ? t.slice(2) : t.slice(1);
      const sub = (args.find((x) => !x.startsWith('-')) ?? 'deploy').toLowerCase();
      if (['login', 'logout', 'switch', 'teams', 'team', 'billing'].includes(sub)) {
        denyPre(
          `"vercel ${sub}" envolve conta/credenciais: peça ao usuário para rodar no próprio terminal.`
        );
      }
      if (
        [
          'env',
          'secrets',
          'pull',
          'domains',
          'domain',
          'dns',
          'certs',
          'alias',
          'remove',
          'rm',
          'project',
          'projects',
        ].includes(sub)
      ) {
        denyPre(
          `"vercel ${sub}" mexe em segredos, domínio (DA-8) ou remove recursos — fora do escopo dos agentes. Peça ao usuário.`
        );
      }
      if (args.includes('--prod') || args.includes('--production') || sub === 'promote') {
        askPre(
          'Deploy de PRODUÇÃO na Vercel. Só prossiga se o usuário aprovou explicitamente nesta conversa (DA-5 bloqueia produção enquanto houver PENDENTE em lojas).'
        );
      }
    }

    if (['npm', 'pnpm', 'yarn'].includes(bin)) {
      const sub = (t[1] ?? '').toLowerCase();
      if (['install', 'i', 'add', 'in'].includes(sub)) {
        const pkgs = t.slice(2).filter((x) => !x.startsWith('-'));
        if (pkgs.length) {
          askPre(
            `Instalar dependência nova (${pkgs.join(', ')}). A Constitution pede aprovação para dependências fora do SPEC. Confirme.`
          );
        }
      }
    }

    // Bloqueia remoção recursiva em pastas protegidas (POSIX rm -r e PowerShell/CMD Remove-Item/ri/del/rd/rmdir)
    const isDeleteCmd = ['rm', 'remove-item', 'ri', 'del', 'erase', 'rd', 'rmdir'].includes(bin);
    const hasRecursiveFlag = t.some(
      (x) => /^-\w*r/i.test(x) || /^-recurse$/i.test(x) || /^\/s$/i.test(x)
    );
    if (isDeleteCmd && hasRecursiveFlag) {
      const protectedTargets = [
        '/',
        '~',
        '.',
        './',
        '..',
        '*',
        'src',
        'tests',
        'specs',
        '.claude',
        '.agents',
        '.git',
        'public',
      ];
      const targets = t
        .slice(1)
        .filter((x) => !x.startsWith('-') && !/^\/[a-z]$/i.test(x))
        .map((x) =>
          unquote(x)
            .replace(/\\/g, '/')
            .replace(/^\.\//, '')
            .replace(/\/+$/, '')
            .toLowerCase() || '/'
        );
      const hit = targets.find((x) => protectedTargets.includes(x));
      if (hit) {
        denyPre(`Remoção recursiva em "${hit}" é proibida (código-fonte, testes, specs ou config).`);
      }
    }
  }

  allowPre();
}

// ---------------------------------------------------------------- arquivos de segredo (PreToolUse)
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
  if (!rel) allowPre();
  const p = outsideProject ? filePath.split(path.sep).join('/') : rel;
  if (SECRET_PATTERNS.some((re) => re.test(p))) {
    denyPre(
      `"${p}" é arquivo de segredo/credencial e está fora do contexto dos agentes. Se precisar de uma variável, use .env.example (sem valores reais) ou peça ao usuário.`
    );
  }
  allowPre();
}

// ---------------------------------------------------------------- regras de conteúdo em src/ (PostToolUse)
function checkContent() {
  if (!rel.startsWith('src/') || !existsSync(path.resolve(root, rel))) okPost();
  let text = '';
  try {
    text = readFileSync(path.resolve(root, rel), 'utf8');
  } catch {
    okPost();
  }
  const problems = [];
  const isSchema = /(^|\/)content(\.config|\/config)\.(ts|mjs|js)$/.test(rel);
  const isTokens = rel === 'src/styles/tokens.css';
  const isContentData = rel.startsWith('src/content/') || rel === 'src/data/site.ts';

  if (!isSchema && /\bpre[cç]os?\b|\bprices?\b|R\$\s?\d/i.test(text)) {
    problems.push('Menção a preço/R$ — o SPEC proíbe preços no site e nos dados (CA05/CA06).');
  }
  if (/<form[\s>]/i.test(text)) {
    problems.push(
      '<form> encontrado — não existe formulário de contato (CA09); o contato é só WhatsApp com escolha de loja.'
    );
  }
  if (/<input[\s>]/i.test(text)) {
    problems.push('<input> encontrado — confirme que não é um formulário de contato (CA09).');
  }
  if (
    !isTokens &&
    /\.(astro|css|scss)$/.test(rel) &&
    /(^|[\s:(,])#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?([0-9a-fA-F]{2})?\b(?![\w-])/m.test(
      text.replace(/href=["'][^"']*["']/g, '')
    )
  ) {
    problems.push(
      'Cor hex fora de src/styles/tokens.css — use os tokens de cor do projeto (Art. IX / CA13).'
    );
  }
  if (!isTokens && /\.(astro|css|scss)$/.test(rel) && /\b(rgba?|hsla?)\(\s*\d/.test(text)) {
    problems.push('Cor rgb/hsl literal fora de src/styles/tokens.css — use os tokens de cor.');
  }
  if (
    /^(src\/components|src\/pages|src\/layouts)\//.test(rel) &&
    /from\s+['"]gsap|import\s*\(\s*['"]gsap|from\s+['"]lenis/.test(text)
  ) {
    problems.push(
      'Componente importando GSAP/Lenis — animações são declaradas por data-anim e lidas por src/scripts/motion.ts.'
    );
  }
  if (
    rel.endsWith('.astro') &&
    /<iframe[^>]*google\.[^>]*maps|<iframe[^>]*maps\.google/i.test(text)
  ) {
    problems.push(
      'iframe do Google Maps no markup — o mapa só pode ser injetado sob demanda (CA10), via src/scripts/lazy-map.ts.'
    );
  }
  if (
    !isContentData &&
    /wa\.me\/\d|\b55\d{10,11}\b|instagram\.com\/[a-z0-9._]+/i.test(text)
  ) {
    problems.push(
      'Contato (WhatsApp/Instagram) hard-coded — dados de loja vêm de src/content/lojas ou src/data/site.ts (Art. VII).'
    );
  }

  if (problems.length) {
    emit({
      overwriteResult: `AVISO DO GUARD (revisão automática de ${rel}):\n- ${problems.join('\n- ')}\nCorrija antes de continuar (ou explique se for falso positivo).`,
    });
  }
  okPost();
}

// ---------------------------------------------------------------- resumo ao iniciar sessão (SessionStart)
function session() {
  const lines = ['[Casa Móveis] Lembretes do projeto:'];
  try {
    const tasks = readFileSync(path.join(root, 'specs/tasks.md'), 'utf8');
    const open = [...tasks.matchAll(/^- \[ \] \*\*(T\d{3})/gm)].map((m) => m[1]);
    const done = [...tasks.matchAll(/^- \[x\] \*\*(T\d{3})/gim)].length;
    lines.push(
      `- Tarefas: ${done} concluídas, ${open.length} abertas. Primeiras abertas: ${open.slice(0, 3).join(', ') || '—'}.`
    );
  } catch {}
  try {
    const od = readFileSync(path.join(root, 'specs/open-decisions.md'), 'utf8');
    const rows = od.split('\n').filter((l) => /^\| \*\*DA-\d+\*\*/.test(l));
    const openDA = rows
      .filter((l) => {
        const cols = l.split('|').map((c) => c.trim());
        return !cols[7];
      })
      .map((l) => l.match(/DA-\d+/)[0]);
    lines.push(`- Decisões em aberto: ${openDA.join(', ') || 'nenhuma'}.`);
  } catch {}
  const hasGit = existsSync(path.join(root, '.git'));
  lines.push(
    hasGit
      ? '- Repositório git: sim.'
      : '- Repositório git: ainda não iniciado (o usuário vai criar no GitHub).'
  );
  lines.push(
    '- Git: trabalho em branch → push → CI verde → main avança por --ff-only. producao = site no ar (só com sim do usuário). Identidade LOCAL do repo; nunca alterar config global do git.'
  );
  lines.push(
    '- Orquestração: /lead (skill em .agents/skills/lead; subagentes dev/qa/review em .agents/plugins/casa-moveis). Verificação: npm run verify.'
  );
  emit({
    injectSteps: [
      {
        systemMessage: {
          systemMessage: lines.join('\n'),
        },
      },
    ],
  });
}

switch (mode) {
  case 'bash':
    checkBash(cmd);
    break;
  case 'files':
    checkFiles();
    break;
  case 'content':
    checkContent();
    break;
  case 'session':
    session();
    break;
  default:
    emit({});
}

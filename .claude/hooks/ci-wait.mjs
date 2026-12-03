// Espera o CI do GitHub Actions para um commit e sai com 0 (verde) ou 1 (falhou/timeout).
// Uso: node .claude/hooks/ci-wait.mjs [sha]   (padrão: HEAD). Repositório público → API sem token.
import { execSync } from 'node:child_process';

const REPO = 'FelipeEsteves007/Csa';
// A API só aceita o SHA completo (SHA curto → zero runs, e o script esperaria à toa).
const sha = execSync(`git rev-parse ${process.argv[2] ?? 'HEAD'}`, { encoding: 'utf8' }).trim();
const start = Date.now();
const deadline = start + 15 * 60_000;

while (Date.now() < deadline) {
  const res = await fetch(`https://api.github.com/repos/${REPO}/actions/runs?head_sha=${sha}`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'ci-wait' },
  });
  if (!res.ok) {
    console.error(`API do GitHub respondeu ${res.status}`);
    process.exit(1);
  }
  const runs = (await res.json()).workflow_runs ?? [];
  if (runs.length && runs.every((r) => r.status === 'completed')) {
    const ok = runs.every((r) => r.conclusion === 'success');
    for (const r of runs) console.log(`${r.name} @ ${r.head_branch} ${sha.slice(0, 7)}: ${r.conclusion} — ${r.html_url}`);
    process.exit(ok ? 0 : 1);
  }
  if (!runs.length && Date.now() - start > 3 * 60_000) {
    console.error(`Nenhum run de CI para ${sha.slice(0, 7)} após 3 min — o commit foi enviado (push)?`);
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, 15_000));
}
console.error(`CI de ${sha.slice(0, 7)} não terminou em 15 min.`);
process.exit(1);

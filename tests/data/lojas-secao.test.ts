import { describe, expect, it } from 'vitest';
import * as site from '../../src/data/site';

// T038 — textos da seção Lojas em src/data/site.ts (provisórios, DA-13).
// Contrato: export `lojasSecao = { titulo: string; subtitulo?: string; emBreve: string; ... }`.
// `emBreve` é o aviso neutro mostrado no lugar de endereço/horário PENDENTE (nunca "PENDENTE" cru).

const s = (site as unknown as { lojasSecao?: { titulo?: string; subtitulo?: string; eyebrow?: string; emBreve?: string } })
  .lojasSecao;

describe('site.lojasSecao', () => {
  it('existe com título e aviso "em breve" não vazios, sem preço nem PENDENTE', () => {
    expect(s, 'export `lojasSecao` ausente em src/data/site.ts').toBeDefined();
    expect(s!.titulo?.trim()).toBeTruthy();
    expect(s!.emBreve?.trim(), '`lojasSecao.emBreve` ausente').toBeTruthy();
    expect(JSON.stringify(s)).not.toMatch(/R\$|PENDENTE/i);
  });

  it('subtítulo e eyebrow, se existirem, não são vazios', () => {
    if (s?.subtitulo !== undefined) expect(s.subtitulo.trim()).not.toBe('');
    if (s?.eyebrow !== undefined) expect(s.eyebrow.trim()).not.toBe('');
  });

  // T081 — textos decididos pelo usuário. O título pode conter "\n" (quebra de linha da referência,
  // renderizada como <br>); o teste compara o texto com espaços/quebras normalizados.
  it('T081: título = "Visite uma de nossas lojas." (quebra de linha normalizada)', () => {
    expect(s?.titulo, '`lojasSecao.titulo` ausente').toBeDefined();
    expect(s!.titulo!.replace(/\s+/g, ' ').trim()).toBe('Visite uma de nossas lojas.');
  });

  it('T081: subtítulo = "Escolha a mais perto de você e fale direto com ela pelo WhatsApp."', () => {
    expect(s?.subtitulo, '`lojasSecao.subtitulo` ausente').toBeDefined();
    expect(s!.subtitulo!.replace(/\s+/g, ' ').trim()).toBe(
      'Escolha a mais perto de você e fale direto com ela pelo WhatsApp.',
    );
  });
});

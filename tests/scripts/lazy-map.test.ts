import { afterEach, describe, expect, it, vi } from 'vitest';
import { iniciarMapas, montarEmbedUrl, temComoChegar, temMapa } from '../../src/scripts/lazy-map';
import { rotulos } from '../../src/data/site';

// T037 + T089 — Mapa sob demanda em modal <dialog id="mapa-loja"> (SPEC F04, CA10, CA11; DA-16).
// Lógica pura (URL e "tem/não tem") + testes unitários de `iniciarMapas(root)` com DOM mínimo em memória.

const ENDERECO = 'Rua Fictícia, 1 - Centro, Cidade Fictícia - SP';
const ENDERECO_2 = 'Av. Exemplo, 200 - Centro, Outra Cidade - SP';
const LINK_1 = 'https://maps.app.goo.gl/exemplo1';
const LINK_2 = 'https://maps.app.goo.gl/exemplo2';
const PEND = 'PENDENTE: dado fictício de teste';

describe('montarEmbedUrl', () => {
  it('monta a URL de embed com a consulta codificada', () => {
    expect(montarEmbedUrl(ENDERECO)).toBe(
      `https://www.google.com/maps?q=${encodeURIComponent(ENDERECO)}&output=embed`,
    );
  });

  it('codifica caracteres especiais (&, #, acentos, espaços)', () => {
    const url = montarEmbedUrl('A & B #1, Avaré');
    expect(url).toContain('q=A%20%26%20B%20%231%2C%20Avar%C3%A9');
    expect(url.endsWith('&output=embed')).toBe(true);
  });

  it('lança erro para consulta vazia', () => {
    expect(() => montarEmbedUrl('')).toThrow();
  });

  it('lança erro para consulta PENDENTE', () => {
    expect(() => montarEmbedUrl(PEND)).toThrow();
  });
});

describe('temMapa', () => {
  it('true com endereço real', () => {
    expect(temMapa({ endereco: ENDERECO })).toBe(true);
  });
  it('false com endereço PENDENTE', () => {
    expect(temMapa({ endereco: PEND })).toBe(false);
  });
});

describe('temComoChegar', () => {
  it('true com link real', () => {
    expect(temComoChegar({ mapa: { linkComoChegar: 'https://maps.app.goo.gl/exemplo' } })).toBe(true);
  });
  it('false com link PENDENTE', () => {
    expect(temComoChegar({ mapa: { linkComoChegar: PEND } })).toBe(false);
  });
});

describe('rótulos (src/data/site.ts)', () => {
  it('verMapa e comoChegar', () => {
    expect(rotulos.verMapa).toBe('Ver mapa');
    expect(rotulos.comoChegar).toBe('Como chegar');
  });
});

describe('rótulos com cidade (src/data/site.ts)', () => {
  it('tituloMapa', () => {
    expect(rotulos.tituloMapa('Avaré')).toBe('Mapa da loja de Avaré');
  });
  it('verMapaDe', () => {
    expect(rotulos.verMapaDe('Avaré')).toBe('Ver mapa da loja de Avaré');
  });
  it('comoChegarA', () => {
    expect(rotulos.comoChegarA('Itaí')).toBe('Como chegar à loja de Itaí');
  });
});

// -----------------------------------------------------------------------------
// T089 — iniciarMapas(root) com modal <dialog id="mapa-loja"> (DOM mínimo em memória)

type Listener = (event: unknown) => void;

function camelParaKebab(nome: string): string {
  return nome.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
}

class FakeElement {
  readonly tagName: string;
  readonly attrs = new Map<string, string>();
  readonly children: FakeElement[] = [];
  readonly listeners = new Map<string, Listener[]>();
  parentElement: FakeElement | null = null;
  ownerDocument: FakeDocument | null = null;
  textContent = '';
  src = '';
  title = '';
  loading = '';
  referrerPolicy = '';
  allowFullscreen = false;
  focusCalls = 0;

  readonly dataset: Record<string, string | undefined>;

  constructor(tag: string, attrs: Record<string, string> = {}) {
    this.tagName = tag.toUpperCase();
    for (const [k, v] of Object.entries(attrs)) this.attrs.set(k, v);

    this.dataset = new Proxy(
      {},
      {
        get: (_target, prop) => {
          if (typeof prop !== 'string') return undefined;
          return this.attrs.get(`data-${camelParaKebab(prop)}`);
        },
        set: (_target, prop, value) => {
          if (typeof prop === 'string') this.attrs.set(`data-${camelParaKebab(prop)}`, String(value));
          return true;
        },
        deleteProperty: (_target, prop) => {
          if (typeof prop === 'string') this.attrs.delete(`data-${camelParaKebab(prop)}`);
          return true;
        },
      },
    );
  }

  get id(): string {
    return this.attrs.get('id') ?? '';
  }

  set id(v: string) {
    this.attrs.set('id', v);
  }

  get hidden(): boolean {
    return this.attrs.has('hidden');
  }

  set hidden(v: boolean) {
    if (v) this.attrs.set('hidden', '');
    else this.attrs.delete('hidden');
  }

  get href(): string {
    return this.attrs.get('href') ?? '';
  }

  set href(v: string) {
    this.attrs.set('href', v);
  }

  get innerHTML(): string {
    return '';
  }

  set innerHTML(v: string) {
    if (v === '') this.replaceChildren();
  }

  append(...nos: FakeElement[]): void {
    for (const no of nos) {
      no.parentElement = this;
      no.ownerDocument = this.ownerDocument;
      this.children.push(no);
    }
  }

  appendChild(no: FakeElement): FakeElement {
    this.append(no);
    return no;
  }

  replaceChildren(...nos: FakeElement[]): void {
    for (const filho of this.children) filho.parentElement = null;
    this.children.length = 0;
    this.append(...nos);
  }

  getAttribute(nome: string): string | null {
    if (nome === 'src' && this.src) return this.src;
    if (nome === 'title' && this.title) return this.title;
    return this.attrs.has(nome) ? (this.attrs.get(nome) ?? '') : null;
  }

  setAttribute(nome: string, valor: string): void {
    this.attrs.set(nome, valor);
    if (nome === 'src') this.src = valor;
    if (nome === 'title') this.title = valor;
  }

  removeAttribute(nome: string): void {
    this.attrs.delete(nome);
    if (nome === 'src') this.src = '';
    if (nome === 'title') this.title = '';
  }

  hasAttribute(nome: string): boolean {
    return this.attrs.has(nome);
  }

  addEventListener(tipo: string, fn: Listener): void {
    const lista = this.listeners.get(tipo) ?? [];
    lista.push(fn);
    this.listeners.set(tipo, lista);
  }

  dispatchEvent(evento: { type: string; target?: unknown; currentTarget?: unknown }): boolean {
    const ev = { ...evento, target: evento.target ?? this, currentTarget: this };
    for (const fn of this.listeners.get(evento.type) ?? []) fn(ev);
    return true;
  }

  click(): void {
    this.dispatchEvent({ type: 'click', target: this });
  }

  focus(): void {
    this.focusCalls += 1;
    if (this.ownerDocument) this.ownerDocument.activeElement = this;
  }

  matches(seletor: string): boolean {
    return seletor
      .split(',')
      .map((s) => s.trim())
      .some((parte) => this.casaParte(parte));
  }

  private casaParte(parte: string): boolean {
    // Suporta combinações simples: tag, #id, [attr], [attr="val"]
    const tokens = parte.match(/^[a-zA-Z0-9-]+|#[a-zA-Z0-9_-]+|\[[^\]]+\]/g);
    if (!tokens || tokens.join('') !== parte) return false;
    for (const tok of tokens) {
      if (tok.startsWith('#')) {
        if (this.id !== tok.slice(1)) return false;
      } else if (tok.startsWith('[')) {
        const m = tok.match(/^\[([^=\]]+)(?:=["']?([^"'\]]*)["']?)?\]$/);
        if (!m) return false;
        if (m[2] === undefined) {
          if (!this.hasAttribute(m[1])) return false;
        } else if (this.getAttribute(m[1]) !== m[2]) {
          return false;
        }
      } else if (this.tagName !== tok.toUpperCase()) {
        return false;
      }
    }
    return true;
  }

  closest(seletor: string): FakeElement | null {
    let atual: FakeElement | null = this;
    while (atual) {
      if (atual.matches(seletor)) return atual;
      atual = atual.parentElement;
    }
    return null;
  }

  private descendentes(): FakeElement[] {
    const res: FakeElement[] = [];
    for (const c of this.children) {
      res.push(c, ...c.descendentes());
    }
    return res;
  }

  querySelector(seletor: string): FakeElement | null {
    return this.querySelectorAll(seletor)[0] ?? null;
  }

  querySelectorAll(seletor: string): FakeElement[] {
    return this.descendentes().filter((el) => el.matches(seletor));
  }
}

class FakeDialogElement extends FakeElement {
  open = false;
  showModalCalls = 0;
  closeCalls = 0;

  constructor(attrs: Record<string, string> = {}) {
    super('dialog', attrs);
  }

  showModal(): void {
    this.showModalCalls += 1;
    this.open = true;
    this.setAttribute('open', '');
  }

  close(): void {
    this.closeCalls += 1;
    if (!this.open) return;
    this.open = false;
    this.removeAttribute('open');
    this.dispatchEvent({ type: 'close', target: this });
  }
}

class FakeDocument extends FakeElement {
  activeElement: FakeElement | null = null;

  constructor() {
    super('#document');
    this.ownerDocument = this;
  }

  override append(...nos: FakeElement[]): void {
    const propagar = (el: FakeElement) => {
      el.ownerDocument = this;
      for (const c of el.children) propagar(c);
    };
    for (const no of nos) {
      no.parentElement = null;
      propagar(no);
      this.children.push(no);
    }
  }

  getElementById(id: string): FakeElement | null {
    return this.querySelector(`#${id}`);
  }

  createElement(tag: string): FakeElement {
    const el = tag.toLowerCase() === 'dialog' ? new FakeDialogElement() : new FakeElement(tag);
    el.ownerDocument = this;
    return el;
  }
}

function montarCenarioModal() {
  const doc = new FakeDocument();
  vi.stubGlobal('document', doc);
  vi.stubGlobal('HTMLDialogElement', FakeDialogElement);
  vi.stubGlobal('HTMLElement', FakeElement);

  const bloco1 = new FakeElement('div', { 'data-mapa': '', 'data-mapa-loja': 'loja-1' });
  const botao1 = new FakeElement('button', {
    type: 'button',
    'data-ver-mapa': '',
    'data-mapa-consulta': ENDERECO,
    'data-mapa-titulo': 'Mapa da loja de Cidade Um',
    'data-mapa-cidade': 'Cidade Um',
    'data-mapa-endereco': ENDERECO,
    'data-mapa-como-chegar': LINK_1,
    'aria-haspopup': 'dialog',
    'aria-controls': 'mapa-loja',
  });
  bloco1.append(botao1);

  const bloco2 = new FakeElement('div', { 'data-mapa': '', 'data-mapa-loja': 'loja-2' });
  const botao2 = new FakeElement('button', {
    type: 'button',
    'data-ver-mapa': '',
    'data-mapa-consulta': ENDERECO_2,
    'data-mapa-titulo': 'Mapa da loja de Outra Cidade',
    'data-mapa-cidade': 'Outra Cidade',
    'data-mapa-endereco': ENDERECO_2,
    'data-mapa-como-chegar': LINK_2,
    'aria-haspopup': 'dialog',
    'aria-controls': 'mapa-loja',
  });
  bloco2.append(botao2);

  const bloco3SemLink = new FakeElement('div', { 'data-mapa': '', 'data-mapa-loja': 'loja-3' });
  const botao3SemLink = new FakeElement('button', {
    type: 'button',
    'data-ver-mapa': '',
    'data-mapa-consulta': ENDERECO,
    'data-mapa-titulo': 'Mapa da loja de Sem Link',
    'data-mapa-cidade': 'Sem Link',
    'data-mapa-endereco': ENDERECO,
    'aria-haspopup': 'dialog',
    'aria-controls': 'mapa-loja',
  });
  bloco3SemLink.append(botao3SemLink);

  const dialog = new FakeDialogElement({
    id: 'mapa-loja',
    'data-mapa-modal': '',
    'aria-labelledby': 'mapa-loja-titulo',
  });
  const titulo = new FakeElement('h2', { id: 'mapa-loja-titulo', 'data-mapa-modal-titulo': '' });
  const endereco = new FakeElement('p', { 'data-mapa-modal-endereco': '' });
  const fechar = new FakeElement('button', { type: 'button', 'data-fecha-mapa': '', 'aria-label': 'Fechar' });
  const quadro = new FakeElement('div', { 'data-mapa-quadro': '' });
  const comoChegar = new FakeElement('a', {
    'data-mapa-modal-como-chegar': '',
    target: '_blank',
    rel: 'noopener noreferrer',
  });
  dialog.append(titulo, endereco, fechar, quadro, comoChegar);

  doc.append(bloco1, bloco2, bloco3SemLink, dialog);

  return { doc, bloco1, botao1, bloco2, botao2, bloco3SemLink, botao3SemLink, dialog, titulo, endereco, fechar, quadro, comoChegar };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('T089 — iniciarMapas com modal <dialog id="mapa-loja">', () => {
  it('marca [data-mapa] com data-mapa-pronto e não abre o modal nem cria iframe antes do clique (CA10)', () => {
    const { doc, bloco1, bloco2, dialog, quadro } = montarCenarioModal();

    iniciarMapas(doc as unknown as ParentNode);

    expect(bloco1.hasAttribute('data-mapa-pronto')).toBe(true);
    expect(bloco2.hasAttribute('data-mapa-pronto')).toBe(true);
    expect(dialog.open).toBe(false);
    expect(dialog.showModalCalls).toBe(0);
    expect(quadro.querySelectorAll('iframe')).toHaveLength(0);
  });

  it('clicar em [data-ver-mapa] abre dialog#mapa-loja, preenche título/endereço/link e cria 1 único iframe com montarEmbedUrl', () => {
    const { doc, botao1, dialog, titulo, endereco, quadro, comoChegar } = montarCenarioModal();

    iniciarMapas(doc as unknown as ParentNode);
    botao1.click();

    expect(dialog.showModalCalls).toBe(1);
    expect(dialog.open).toBe(true);
    expect(titulo.textContent).toContain('Cidade Um');
    expect(endereco.textContent).toContain(ENDERECO);
    expect(comoChegar.href).toBe(LINK_1);
    expect(comoChegar.hidden).toBe(false);

    const iframes = quadro.querySelectorAll('iframe');
    expect(iframes).toHaveLength(1);
    expect(iframes[0].src).toBe(montarEmbedUrl(ENDERECO));
    expect(iframes[0].title).toBe('Mapa da loja de Cidade Um');
  });

  it('clicar em outra loja troca o src e metadados mantendo 1 único iframe (sem duplicar)', () => {
    const { doc, botao1, botao2, dialog, titulo, endereco, fechar, quadro, comoChegar } = montarCenarioModal();

    iniciarMapas(doc as unknown as ParentNode);
    botao1.click();
    expect(quadro.querySelectorAll('iframe')).toHaveLength(1);
    expect(quadro.querySelector('iframe')!.src).toBe(montarEmbedUrl(ENDERECO));

    fechar.click();
    expect(dialog.open).toBe(false);

    botao2.click();
    expect(dialog.open).toBe(true);
    expect(titulo.textContent).toContain('Outra Cidade');
    expect(endereco.textContent).toContain(ENDERECO_2);
    expect(comoChegar.href).toBe(LINK_2);

    const iframes = quadro.querySelectorAll('iframe');
    expect(iframes).toHaveLength(1);
    expect(iframes[0].src).toBe(montarEmbedUrl(ENDERECO_2));
    expect(iframes[0].title).toBe('Mapa da loja de Outra Cidade');
  });

  it('loja sem data-mapa-como-chegar oculta [data-mapa-modal-como-chegar] sem vazar link anterior', () => {
    const { doc, botao1, botao3SemLink, fechar, comoChegar } = montarCenarioModal();

    iniciarMapas(doc as unknown as ParentNode);
    botao1.click();
    expect(comoChegar.hidden).toBe(false);
    expect(comoChegar.href).toBe(LINK_1);

    fechar.click();
    botao3SemLink.click();
    expect(comoChegar.hidden).toBe(true);
  });

  it('fechar por [data-fecha-mapa] fecha o dialog e devolve o foco ao botão que abriu', () => {
    const { doc, botao1, botao2, dialog, fechar } = montarCenarioModal();

    iniciarMapas(doc as unknown as ParentNode);

    botao1.click();
    expect(dialog.open).toBe(true);
    fechar.click();
    expect(dialog.open).toBe(false);
    expect(botao1.focusCalls).toBe(1);
    expect(doc.activeElement).toBe(botao1);

    botao2.click();
    expect(dialog.open).toBe(true);
    // Simula fechamento nativo (ex.: Esc disparando close)
    dialog.close();
    expect(dialog.open).toBe(false);
    expect(botao2.focusCalls).toBe(1);
    expect(doc.activeElement).toBe(botao2);
  });

  it('idempotência: chamar iniciarMapas duas vezes não duplica listeners nem iframes', () => {
    const { doc, botao1, dialog, quadro, fechar } = montarCenarioModal();

    iniciarMapas(doc as unknown as ParentNode);
    iniciarMapas(doc as unknown as ParentNode);

    botao1.click();
    expect(dialog.showModalCalls).toBe(1);
    expect(quadro.querySelectorAll('iframe')).toHaveLength(1);

    fechar.click();
    expect(dialog.closeCalls).toBe(1);
    expect(botao1.focusCalls).toBe(1);
  });
});

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { areaLivreQuarto } from '../../src/scripts/quarto-3d';
import { CANTOS_QUARTO, enquadrarPontosNaArea } from '../../src/scripts/quarto-3d-cena';

// T087 — Prova matemática de enquadramento do quarto 3D: em 1024..1920 px e em todas as etapas em que o quarto
// aparece (02 Estrutura .. 06 Casa, inclusive 05 Luz do print do usuário), nenhum canto da parede/piso invade a
// coluna de texto à esquerda nem é cortado na borda direita.

const ETAPAS_QUARTO = [
  { nome: '02 Estrutura', r: 10.2, th: 0.78, ph: 0.4, tx: -0.2, ty: 0.75, tz: -0.75 },
  { nome: '03 Abrigo', r: 11.6, th: 0.72, ph: 0.42, tx: -0.05, ty: 0.95, tz: -0.6 },
  { nome: '04 Aconchego', r: 10.6, th: 0.62, ph: 0.36, tx: -0.25, ty: 0.85, tz: -0.4 },
  { nome: '05 Luz', r: 9.4, th: 0.5, ph: 0.3, tx: 0.15, ty: 0.85, tz: -1.0 },
  { nome: '06 Casa', r: 12.2, th: 0.18, ph: 0.34, tx: 0.2, ty: 0.95, tz: -0.4 },
] as const;

const TELAS = [
  { largura: 1024, altura: 768, textoDireita: 369 },
  { largura: 1280, altura: 800, textoDireita: 435 },
  { largura: 1440, altura: 900, textoDireita: 440 },
  { largura: 1920, altura: 1080, textoDireita: 440 },
] as const;

describe('T087 — enquadrarPontosNaArea (parede 3D nunca invade a coluna de texto de 1024 a 1920 px)', () => {
  for (const tela of TELAS) {
    for (const etapa of ETAPAS_QUARTO) {
      it(`${tela.largura}x${tela.altura} · ${etapa.nome}: todos os cantos do quarto ficam dentro da área livre à direita`, () => {
        const camera = new THREE.PerspectiveCamera(32, tela.largura / tela.altura, 0.1, 100);
        const area = areaLivreQuarto({
          largura: tela.largura,
          altura: tela.altura,
          textoDireita: tela.textoDireita,
          topoHeader: 72,
        });
        const alvo = new THREE.Vector3(etapa.tx, etapa.ty, etapa.tz);

        // Testa também os extremos de paralaxe do mouse (±0.05 rad em th, ±0.025 rad em ph)
        for (const [dth, dph] of [
          [0, 0],
          [-0.05, 0.025],
          [0.05, -0.025],
        ] as const) {
          const res = enquadrarPontosNaArea({
            camera,
            pontos: CANTOS_QUARTO,
            alvo,
            rMin: etapa.r,
            th: etapa.th + dth,
            ph: etapa.ph + dph,
            vw: tela.largura,
            vh: tela.altura,
            area,
          });

          // Aplica o resultado na câmera real e projeta todos os 8 cantos do quarto
          camera.position.set(
            alvo.x + res.r * Math.cos(etapa.ph + dph) * Math.sin(etapa.th + dth),
            alvo.y + res.r * Math.sin(etapa.ph + dph),
            alvo.z + res.r * Math.cos(etapa.ph + dph) * Math.cos(etapa.th + dth),
          );
          camera.lookAt(alvo);
          camera.setViewOffset(tela.largura, tela.altura, res.ox, res.oy, tela.largura, tela.altura);
          camera.updateMatrixWorld();

          const v = new THREE.Vector3();
          let minX = Infinity;
          let maxX = -Infinity;
          let minY = Infinity;
          let maxY = -Infinity;
          for (const p of CANTOS_QUARTO) {
            v.copy(p).project(camera);
            const sx = (v.x * 0.5 + 0.5) * tela.largura;
            const sy = (-v.y * 0.5 + 0.5) * tela.altura;
            minX = Math.min(minX, sx);
            maxX = Math.max(maxX, sx);
            minY = Math.min(minY, sy);
            maxY = Math.max(maxY, sy);
          }

          expect(minX, `parede invadiu a coluna do texto (${Math.round(minX)} < ${Math.round(area.x0)})`).toBeGreaterThanOrEqual(
            area.x0 - 1,
          );
          expect(maxX, `quarto cortado na direita (${Math.round(maxX)} > ${Math.round(area.x1)})`).toBeLessThanOrEqual(area.x1 + 1);
          expect(minY, `quarto subiu acima do topo livre (${Math.round(minY)} < ${Math.round(area.y0)})`).toBeGreaterThanOrEqual(
            area.y0 - 1,
          );
          expect(maxY, `quarto cortado embaixo (${Math.round(maxY)} > ${Math.round(area.y1)})`).toBeLessThanOrEqual(area.y1 + 1);
        }
      });
    }
  }
});

'use client';

import { useEffect, useRef } from 'react';

export type CardData = {
  displayName: string;
  memberNumber: string;
  className: string;
  validUntil: string;
  level: number;
  levelTitle: string;
  xp: number;
};

/** Emblema quadrado do time (fundo transparente) — nunca o logo retrato. */
const EMBLEM_SRC = '/icons/icon-512.png';

/** Layout da carteirinha no espaço 900x560 (mesmo nos dois formatos). */
const LAYOUT = {
  logo: { x: 55, y: 55, size: 190, cx: 150, cy: 150, r: 95 },
  title: { x: 280, baseline: 105 },
  subtitle: { x: 280, baseline: 145 },
  name: { x: 60, baseline: 330, maxWidth: 780 },
  labels: { baseline: 390, cols: [60, 300, 470, 680] },
  values: { baseline: 435, cols: [60, 300, 470, 680] },
  xp: { x: 60, baseline: 505 },
  bar: { x: 60, y: 520, w: 180, h: 8 },
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('não carregou ' + src));
    img.src = src;
  });
}

function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, px: number, maxWidth: number) {
  let size = px;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  const w = ctx.measureText(text).width;
  if (w > maxWidth) size = Math.floor((size * maxWidth) / w);
  return `${weight} ${size}px system-ui, sans-serif`;
}

/** Desenha a carteirinha num canvas 900x560 — mesmo layout do cartão HTML. */
function drawCard(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, data: CardData) {
  const W = 900;
  const H = 560;
  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#c1121f';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);
  ctx.strokeStyle = '#2c2c2c';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, W - 44, H - 44);

  // faixa multicam (cantos)
  ctx.fillStyle = '#b7a77a';
  ctx.fillRect(22, 22, 14, H - 44);

  // logo (emblema quadrado, proporções corretas)
  if (img) {
    const { cx, cy, r, x, y, size } = LAYOUT.logo;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(img, x, y, size, size);
    ctx.restore();
    ctx.strokeStyle = '#b7a77a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f2f2f2';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText('RAAS AIRSOFT TEAM', LAYOUT.title.x, LAYOUT.title.baseline);
  ctx.fillStyle = '#b7a77a';
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText('CARTEIRINHA DE OPERADOR', LAYOUT.subtitle.x, LAYOUT.subtitle.baseline);

  ctx.fillStyle = '#f2f2f2';
  ctx.font = fitFont(ctx, data.displayName.toUpperCase(), 800, 52, LAYOUT.name.maxWidth);
  ctx.fillText(data.displayName.toUpperCase(), LAYOUT.name.x, LAYOUT.name.baseline);

  const labels = ['Nº DE MEMBRO', 'CLASSE', 'NÍVEL', 'VALIDADE'];
  ctx.font = '600 26px system-ui, sans-serif';
  ctx.fillStyle = '#a8a8a8';
  labels.forEach((t, i) => ctx.fillText(t, LAYOUT.labels.cols[i], LAYOUT.labels.baseline));

  const levelText = `Nv. ${data.level} · ${data.levelTitle}`;
  ctx.fillStyle = '#f2f2f2';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(data.memberNumber || '—', LAYOUT.values.cols[0], LAYOUT.values.baseline);
  ctx.fillText(data.className, LAYOUT.values.cols[1], LAYOUT.values.baseline);
  ctx.font = fitFont(ctx, levelText, 800, 30, 200);
  ctx.fillText(levelText, LAYOUT.values.cols[2], LAYOUT.values.baseline);
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(data.validUntil || '—', LAYOUT.values.cols[3], LAYOUT.values.baseline);

  ctx.fillStyle = '#a8a8a8';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText(`${data.xp} XP acumulado`, LAYOUT.xp.x, LAYOUT.xp.baseline);
  ctx.fillStyle = '#c1121f';
  ctx.fillRect(LAYOUT.bar.x, LAYOUT.bar.y, LAYOUT.bar.w, LAYOUT.bar.h);
}

/** Carteirinha como cartão HTML (pré-visualização) + PNG e impressão. */
export default function CardGenerator({ data }: { data: CardData }) {
  const emblemRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    let alive = true;
    loadImage(EMBLEM_SRC)
      .then((img) => {
        if (alive) emblemRef.current = img;
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  async function download() {    try {
      const img = emblemRef.current ?? (await loadImage(EMBLEM_SRC));
      emblemRef.current = img;
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 560;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      drawCard(ctx, img, data);
      const a = document.createElement('a');
      a.download = `carteirinha-raas-${data.memberNumber || 'operador'}.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
    } catch {
      // sem o emblema, gera mesmo assim (só o cartão, sem o logo)
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 560;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      drawCard(ctx, null, data);
      const a = document.createElement('a');
      a.download = `carteirinha-raas-${data.memberNumber || 'operador'}.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
    }
  }

  // textos prontos numa string só: o React não insere comentários entre os nós
  const levelText = `Nv. ${data.level} · ${data.levelTitle}`;
  const xpText = `${data.xp} XP acumulado`;

  return (
    <div className="idcard-wrap">
      <div className="idcard" role="img" aria-label={`Carteirinha de operador ${data.displayName}, ${data.memberNumber}`}>
        <div className="idcard-stripe" />
        <div className="idcard-logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={EMBLEM_SRC} alt="Logo RAAS Airsoft Team" />
        </div>
        <div className="idcard-title">RAAS AIRSOFT TEAM</div>
        <div className="idcard-subtitle">CARTEIRINHA DE OPERADOR</div>
        <div className="idcard-name">{data.displayName.toUpperCase()}</div>
        <div className="idcard-label" style={{ left: '6.7%' }}>Nº DE MEMBRO</div>
        <div className="idcard-label" style={{ left: '33.3%' }}>CLASSE</div>
        <div className="idcard-label" style={{ left: '52.2%' }}>NÍVEL</div>
        <div className="idcard-label" style={{ left: '75.6%' }}>VALIDADE</div>
        <div className="idcard-value" style={{ left: '6.7%' }}>{data.memberNumber || '—'}</div>
        <div className="idcard-value" style={{ left: '33.3%' }}>{data.className}</div>
        <div className="idcard-value idcard-value-level" style={{ left: '52.2%' }}>
          {levelText}
        </div>
        <div className="idcard-value" style={{ left: '75.6%' }}>{data.validUntil || '—'}</div>
        <div className="idcard-xp">{xpText}</div>
        <div className="idcard-bar" />
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }} className="no-print">
        <button className="btn" type="button" onClick={download}>Baixar carteirinha (PNG)</button>
        <button className="btn btn-secondary" type="button" onClick={() => window.print()}>Imprimir</button>
      </div>
    </div>
  );
}

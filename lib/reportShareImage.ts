import { REPORT_SHARE_FORMATS, type ReportShareData, type ReportShareFormat } from './reportShare';

const green = '#15803D';
const red = '#B91C1C';
const muted = '#526072';
const descriptions = { TWK: 'Wawasan Kebangsaan', TIU: 'Intelegensia Umum', TKP: 'Karakteristik Pribadi', SKB: 'Kompetensi Bidang' };

function loadLogo(source: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const logo = new Image();
    logo.crossOrigin = 'anonymous';
    const timeout = window.setTimeout(() => { logo.src = ''; resolve(null); }, 8000);
    logo.onload = () => { window.clearTimeout(timeout); resolve(logo); };
    logo.onerror = () => { window.clearTimeout(timeout); resolve(null); };
    logo.src = source;
  });
}

/** Draw a fresh image from report data; no screenshot, upload, or third-party rendering service. */
export async function generateReportShareImage(data: ReportShareData, format: ReportShareFormat): Promise<Blob> {
  await document.fonts.ready;
  const logo = await loadLogo(data.brand.logo) ?? await loadLogo('/logo_only.png');
  const customLogo = !!logo && data.brand.customLogo && logo.src === new URL(data.brand.logo, window.location.href).href;
  const family = getComputedStyle(document.body).fontFamily || 'Arial, sans-serif';
  const size = REPORT_SHARE_FORMATS[format];
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Browser belum mendukung pembuatan gambar.');
  const ctx: CanvasRenderingContext2D = context;
  ctx.scale(2, 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 540, size.height / 2);
  // Reflow the content across the story instead of centering a shorter feed card.
  const contentHeight = 860;
  const layoutY = (value: number) => value * contentHeight / 675;
  ctx.translate(0, (size.height / 2 - contentHeight) / 2);
  ctx.textBaseline = 'alphabetic';

  function text(value: string, x: number, y: number, fontSize = 14, weight = 400, fill = muted, maxWidth?: number, align: CanvasTextAlign = 'left', localCoordinates = false) {
    if (!localCoordinates && fontSize < 40) fontSize *= 1.08;
    ctx.font = `${weight} ${fontSize}px ${family}`;
    if (maxWidth) while (ctx.measureText(value).width > maxWidth && fontSize > 9) ctx.font = `${weight} ${--fontSize}px ${family}`;
    ctx.fillStyle = fill;
    ctx.textAlign = align;
    ctx.fillText(value, x, localCoordinates ? y : layoutY(y), maxWidth && maxWidth > 0 ? maxWidth : undefined);
  }
  function rule(y: number, fill = '#DCE3EB', height = 1) { ctx.fillStyle = fill; ctx.fillRect(32, layoutY(y), 476, height); }
  function brand(y: number, compact = false) {
    const height = compact ? 28 : 34;
    if (logo) {
      const width = customLogo ? Math.min(220, logo.naturalWidth / logo.naturalHeight * height) : height;
      const drawHeight = customLogo ? width * logo.naturalHeight / logo.naturalWidth : height;
      ctx.drawImage(logo, 32, layoutY(y) - drawHeight, width, drawHeight);
      if (customLogo) return;
    }
    text(data.brand.name, logo ? 32 + height + 8 : 32, y - 5, compact ? 14 : 17, 800, data.brand.primary, 260);
  }
  function title(value: string) {
    ctx.font = `800 24px ${family}`;
    const words = value.replace(/\s+/g, ' ').trim().split(' ');
    let line = '';
    const lines: string[] = [];
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > 476 && line) { lines.push(line); line = word; } else line = next;
    }
    if (line) lines.push(line);
    lines.slice(0, 2).forEach((value, index) => text(`${value}${index === 1 && lines.length > 2 ? '…' : ''}`, 32, 114 + index * 29, 24, 800, '#172B47', 476));
  }

  brand(48);
  text(data.date, 508, 43, 12, 500, muted, 145, 'right');
  rule(63, data.brand.primary, 2);
  rule(68, data.brand.primary);
  text(`LEMBAR HASIL TRYOUT ${data.type} CPNS`, 32, 91, 11, 700, muted);
  title(data.title);
  text('TOTAL SKOR', 32, 186, 12, 700);
  ctx.fillStyle = '#F59E0B'; ctx.fillRect(32, layoutY(194), 34, 2);

  if (data.passed != null) {
    const tone = data.passed ? green : red;
    ctx.save(); ctx.translate(409, layoutY(206)); ctx.rotate(-0.14);
    ctx.strokeStyle = tone; ctx.lineWidth = 3; ctx.strokeRect(-88, -40, 176, 80);
    ctx.lineWidth = 1; ctx.strokeRect(-81, -33, 162, 66);
    const stamp = data.type === 'SKB' ? data.passed ? 'TERCAPAI' : 'BELUM TERCAPAI' : data.passed ? 'LOLOS' : 'BELUM LOLOS';
    text(stamp, 0, 1, data.passed ? 34 : 20, 800, tone, 150, 'center', true);
    text(data.type === 'SKB' ? 'TARGET SKOR' : 'PASSING GRADE', 0, 23, 10, 700, tone, 150, 'center', true);
    ctx.restore();
  }
  let scoreSize = 160;
  ctx.font = `800 ${scoreSize}px ${family}`;
  while (ctx.measureText(String(data.score)).width > 285 && scoreSize > 24) ctx.font = `800 ${--scoreSize}px ${family}`;
  const scoreWidth = ctx.measureText(String(data.score)).width;
  text(String(data.score), 26, 330, scoreSize, 800, data.brand.primary);
  if (data.maximum != null) text(`/${data.maximum}`, 38 + scoreWidth, 329, 29, 700, muted, 476 - scoreWidth - 12);
  text(`${data.answered} dari ${data.questionCount} soal dijawab${data.duration === 'Belum tersedia' ? '' : ` · ${data.duration}`}`, 32, 363, 14, 500, '#334155', 476);
  text(data.passed == null ? data.type === 'SKB' ? 'Target latihan belum diatur.' : 'Status PG belum tersedia untuk format tryout ini.' : data.type === 'SKB' ? 'Target skor adalah target latihan, bukan kelulusan seleksi.' : data.historical ? 'Acuan soal saat ini. Status PG bukan kelulusan seleksi.' : 'Status berdasarkan passing grade, bukan kelulusan seleksi.', 32, 382, 9, 400, muted, 476);

  const start = data.categories.length === 1 ? 449 : 430;
  text('SUBTES', 32, 407, 10, 700);
  text('SKOR', 318, 407, 10, 700, muted, undefined, 'right');
  text(data.type === 'SKB' ? 'TARGET' : 'BATAS', 402, 407, 10, 700, muted, undefined, 'right');
  text('SELISIH', 508, 407, 10, 700, muted, undefined, 'right');
  rule(414, data.brand.primary);
  data.categories.forEach((entry, index) => {
    const y = start + index * 58;
    text(entry.category, 32, y + 15, 23, 800, '#172B47');
    text(descriptions[entry.category], 105, y + 14, 9, 500, muted, 121);
    text(String(entry.score), 286, y + 15, 22, 800, '#172B47', 60, 'right');
    if (entry.maximum != null) text(`/${entry.maximum}`, 290, y + 14, 11, 500, muted, 47);
    text(entry.threshold == null ? '—' : String(entry.threshold), 402, y + 15, 17, 500, muted, 55, 'right');
    text(entry.difference == null ? '—' : `${entry.difference >= 0 ? '+' : ''}${entry.difference}`, 508, y + 15, 23, 800, entry.difference == null ? muted : entry.difference >= 0 ? green : red, 88, 'right');
    rule(y + 29, '#DCE3EB', 3);
    if (entry.barMaximum > 0) {
      ctx.fillStyle = data.brand.primary;
      ctx.fillRect(32, layoutY(y + 29), 476 * Math.max(0, Math.min(1, entry.score / entry.barMaximum)), 3);
      if (entry.threshold != null && entry.threshold <= entry.barMaximum) {
        ctx.fillStyle = '#F59E0B'; ctx.fillRect(31 + 476 * entry.threshold / entry.barMaximum, layoutY(y + 29) - 4, 2, 11);
      }
    }
    rule(y + 44);
  });

  if (data.strongest) {
    text('TERKUAT', 32, 601, 9, 700);
    text(`${data.strongest.name} ${data.strongest.percentage}%`, 32, 619, 12, 600, '#172B47', 228);
  }
  if (data.weakest) {
    text('FOKUS LATIHAN', 280, 601, 9, 700);
    text(`${data.weakest.name} ${data.weakest.percentage}%`, 280, 619, 12, 600, '#172B47', 228);
  }
  rule(631, data.brand.primary, 2);
  brand(662, true);
  text('Ukur kesiapan CPNS kamu juga.', 508, 650, 11, 600, data.brand.primary, 215, 'right');
  text(data.websiteLabel, 508, 667, 12, 700, data.brand.secondary, 215, 'right');

  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Gambar belum berhasil dibuat. Coba lagi.')), 'image/png'));
}

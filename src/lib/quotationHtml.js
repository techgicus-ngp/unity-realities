import logoAsset from '../assets/logo.jpg';

const BLUE = '#27549A';   // the blue of the stamped letterhead
const INK = '#111';

const inr = (n) => `₹${Math.round(n || 0).toLocaleString('en-IN')}`;
const sq = (n) => (n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

const dfmt = (d) => (d
  ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  : '');

/* 1st, 2nd, 3rd, 4th … 11th, 12th, 13th, 20th, 21st */
const ordinal = (n) => {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'}`;
};

/* HTML-escape everything that came from a user. */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

/* one form row: blue label, then the value sitting on a ruled line.
   `suffix` is small text after the value (the 20% on the down payment). */
const field = (label, value, { suffix = '' } = {}) => `
  <div class="f">
    <span class="f-l">${esc(label)}</span>
    <span class="f-v">${esc(value || '')}</span>
    ${suffix ? `<span class="f-s">${esc(suffix)}</span>` : ''}
  </div>`;

const pair = (a, b) => `<div class="pair">${a}${b}</div>`;

export function quotationHtml(q, { logo = '' } = {}) {
  const ref = q.id ? q.id.slice(0, 8).toUpperCase() : '';

  /* older records may not have these saved */
  const months = q.emiMonths || 35;
  const day = q.emiDay || 20;
  const balance = q.loanAmount ?? q.balanceAmount ?? 0;
  const emi = q.emiAmount || Math.round(balance / months);
  const downPct = Math.round(q.downPaymentPercent || 20);

  return `<!doctype html>
<html><head><meta charset="utf-8"><title>Quotation ${esc(q.customerName)} ${esc(q.plotNumber)}</title>
<style>
  @page { size: A4; margin: 12mm 12mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0; color: ${INK}; font-size: 14px; line-height: 1.4;
    font-family: 'Noto Sans', 'Inter', 'Segoe UI', system-ui, sans-serif;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }

  /* ── letterhead ─────────────────────────────── */
  .om { text-align: center; font-size: 9px; color: ${BLUE}; margin-bottom: 4px; }
  .head { display: flex; align-items: center; gap: 14px; }
  .head img { width: 190px; height: auto; object-fit: contain; flex: none; }
  .head .name { width: 190px; flex: none; color: ${BLUE}; font-weight: 700; font-size: 20px; }
  .vr { width: 1.5px; align-self: stretch; background: ${BLUE}; flex: none; }
  .addr { color: ${BLUE}; font-size: 9.5px; line-height: 1.45; font-weight: 600; }
  .addr p { margin: 0 0 5px; }
  .rule1 { border-top: 3.5px solid ${BLUE}; margin-top: 10px; }
  .rule2 { border-top: 1.5px solid ${BLUE}; margin-top: 3px; }

  /* ── No. (left) and Date (right) ────────────── */
  .top { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 22px; }
  .top .f { margin-top: 0; flex: none; }
  .top .no { width: 210px; }
  .top .dt { width: 250px; }
  .top .no .f-v { white-space: nowrap; word-break: normal; }

  /* ── the form ───────────────────────────────── */
  .f { display: flex; align-items: flex-end; gap: 8px; margin-top: 20px; min-width: 0; flex: 1; }
  .f-l { color: ${BLUE}; font-weight: 600; white-space: nowrap; }
  .f-v { flex: 1; min-width: 0; border-bottom: 1.3px solid ${BLUE}; min-height: 24px;
         padding: 0 6px 1px; font-weight: 600; word-break: break-word; }
  .f-s { color: ${BLUE}; font-weight: 700; white-space: nowrap; }
  .pair { display: flex; gap: 26px; }
  .hint { color: #5d6b82; font-size: 10.5px; margin: 4px 0 0 4px; }

  .addr-lines {
    flex: 1; min-height: 84px; line-height: 28px; padding: 0 6px; font-weight: 600;
    background: repeating-linear-gradient(to bottom, transparent 0, transparent 27px, ${BLUE} 27px, ${BLUE} 28.3px);
    word-break: break-word;
  }
  .f.top-align { align-items: flex-start; }
  .f.top-align .f-l { line-height: 28px; }

  .sign { display: flex; justify-content: space-between; margin-top: 70px; }
  .sign div { color: ${BLUE}; font-weight: 600; text-align: center; }
  .sign .line { width: 170px; border-top: 1.3px solid ${BLUE}; padding-top: 4px; }

  .foot { margin-top: 28px; text-align: center; font-size: 9px; color: #7b8798; }
</style></head>
<body>

  <div class="om">|| Om Sai Ram ||</div>
  <div class="head">
    ${logo ? `<img src="${esc(logo)}" alt="Unity Realities">` : '<div class="name">UNITY REALITIES</div>'}
    <div class="vr"></div>
    <div class="addr">
      <p><b>Office:</b> Shop No.6, Pancham Estate, Dixit Nagar, Nagpur - 440026.</p>
      <p><b>Corporate Office:</b> Shop No. S01/A, Ekam Enclave Apartment, Near Dr. Babasaheb
         Ambedkar Charitable Hospital, Nari Road, Nagpur - 440026.</p>
      <p><b>Mob. No. 8237766051</b> &nbsp;|&nbsp; www.unityrealities.in</p>
    </div>
  </div>
  <div class="rule1"></div><div class="rule2"></div>

  <div class="top">
    <div class="f no"><span class="f-l">No.</span><span class="f-v">${esc(ref)}</span></div>
    <div class="f dt"><span class="f-l">Date</span><span class="f-v">${esc(dfmt(q.quotationDate))}</span></div>
  </div>

  ${field('Name', q.customerName)}

  <div class="f top-align">
    <span class="f-l">Address</span>
    <span class="addr-lines">${esc(q.address || '')}</span>
  </div>

  ${pair(field('Mouza', q.mouza), field('Khasra No.', q.khasra))}
  ${pair(field('Plot No.', q.plotNumber), field('Square Feet', sq(q.plotSize)))}
  ${field('Project Name', q.projectName)}
  ${field('Rate', `${inr(q.ratePerSqFt)} / sq ft`)}
  ${field('Total Payment', inr(q.totalPlotAmount))}
  ${field('Down Payment', inr(q.downPayment), { suffix: `${downPct}%` })}
  ${field('Balance Payment', inr(balance))}
  ${field(`EMI (${months} months)`, inr(emi))}
  ${field('EMI Date', `${ordinal(day)} of every month`)}
  <div class="hint">First EMI: ${esc(dfmt(q.firstEmiDate) || '—')} &nbsp;·&nbsp; Last EMI: ${esc(dfmt(q.lastEmiDate) || '—')}</div>
  ${field('Sale Deed Date', dfmt(q.saleDeederDate))}

  <div class="sign">
    <div class="line">Company Signature</div>
    <div class="line">Customer Signature</div>
  </div>

  <div class="foot">This is a computer-generated quotation. All amounts are in Indian Rupees (₹).</div>

</body></html>`;
}

/**
 * Inline the logo as a data URI (the print window is about:blank and
 * cannot resolve a root-relative bundler URL). Cached per session.
 */
let cachedLogo = null;

async function logoAsDataUrl(src) {
  if (!src) return '';
  if (src.startsWith('data:')) return src;
  if (cachedLogo) return cachedLogo;
  try {
    const blob = await (await fetch(src)).blob();
    cachedLogo = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    return cachedLogo;
  } catch {
    return new URL(src, window.location.href).href;
  }
}

/**
 * Write the document into a new window, optionally printing it.
 * The window must be opened synchronously, before the first await, or the
 * pop-up blocker treats it as unrelated to the click.
 */
async function openQuotationWindow(q, opts = {}, print) {
  const w = window.open('', '_blank', 'width=900,height=1200');
  if (!w) return false;               // pop-up blocked

  const logo = await logoAsDataUrl(opts.logo ?? logoAsset);
  w.document.write(quotationHtml(q, { ...opts, logo }));
  w.document.close();

  if (print) {
    await Promise.all([...w.document.images].map((img) => (img.complete
      ? null
      : new Promise((resolve) => { img.onload = img.onerror = resolve; }))));
    w.focus();
    w.print();
  }
  return true;
}

/** Open the print sheet. Resolves false if the pop-up was blocked. */
export function printQuotation(q, opts) {
  return openQuotationWindow(q, opts, true);
}

/** Preview without the print sheet — same document, no dialog. */
export function previewQuotation(q, opts) {
  return openQuotationWindow(q, opts, false);
}
/* ── PDF file (download / share on WhatsApp) ───────────────────────────
   Renders the SAME quotationHtml sheet off-screen and turns it into an A4
   PDF in the browser, so the PDF matches the print exactly.
   Needs:  npm i jspdf html2canvas   (loaded only when a PDF is made) */

const A4_PX = 794;               // A4 width at 96 dpi
const PAGE_MM = { w: 210, h: 297 };

/** Quotation_<Customer>_Plot<No>.pdf */
export function quotationPdfName(q) {
  const safe = (s) => String(s || '').trim().replace(/[^A-Za-z0-9 _-]/g, '').replace(/\s+/g, '_');
  const name = safe(q.customerName) || 'Quotation';
  const plot = safe(q.plotNumber);
  return `Quotation_${name}${plot ? `_Plot${plot}` : ''}.pdf`;
}

/** Build the PDF. Resolves to a File (a Blob with a name). */
export async function quotationPdf(q, opts = {}) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);
  const logo = await logoAsDataUrl(opts.logo ?? logoAsset);

  /* off-screen iframe, A4 wide, so the sheet lays out like on paper */
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  Object.assign(frame.style, {
    position: 'fixed', left: '-10000px', top: '0',
    width: `${A4_PX}px`, height: '1123px', border: '0',
  });
  document.body.appendChild(frame);

  try {
    const doc = frame.contentDocument;
    /* @page margins don't exist on a canvas — use body padding instead */
    const html = quotationHtml(q, { ...opts, logo }).replace(
      '</style>',
      `body { width: ${A4_PX}px; padding: 12mm; background: #fff; }</style>`,
    );
    doc.open();
    doc.write(html);
    doc.close();

    await Promise.all([...doc.images].map((img) => (img.complete
      ? null
      : new Promise((resolve) => { img.onload = img.onerror = resolve; }))));
    if (doc.fonts && doc.fonts.ready) await doc.fonts.ready;

    const canvas = await html2canvas(doc.body, {
      scale: 2, backgroundColor: '#ffffff', useCORS: true,
      windowWidth: A4_PX, width: A4_PX,
    });

    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const pagePx = Math.floor((canvas.width * PAGE_MM.h) / PAGE_MM.w);

    /* slice the tall canvas into A4 pages */
    for (let y = 0, first = true; y < canvas.height; y += pagePx, first = false) {
      const h = Math.min(pagePx, canvas.height - y);
      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = h;
      slice.getContext('2d').drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
      if (!first) pdf.addPage();
      pdf.addImage(
        slice.toDataURL('image/jpeg', 0.92), 'JPEG',
        0, 0, PAGE_MM.w, (h * PAGE_MM.w) / canvas.width,
      );
    }

    const blob = pdf.output('blob');
    return new File([blob], quotationPdfName(q), { type: 'application/pdf' });
  } finally {
    frame.remove();
  }
}

/** Save a PDF file to the device. */
export function downloadPdfFile(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* 10-digit Indian mobile → 91XXXXXXXXXX for wa.me, else '' */
const waNumber = (phone) => {
  const d = String(phone || '').replace(/\D/g, '');
  if (d.length === 10) return `91${d}`;
  if (d.length === 12 && d.startsWith('91')) return d;
  return '';
};

/**
 * Share the PDF. On phones the share sheet opens with the PDF attached —
 * pick WhatsApp. Where files can't be shared (most desktops) the PDF is
 * downloaded and WhatsApp opens with the message, so it can be attached.
 * Call it straight from the click, with a PDF already built: browsers
 * only allow sharing right after a tap.
 * Resolves 'shared' | 'cancelled' | 'downloaded'.
 */
export async function shareQuotationPdf(q, file) {
  const text = `Quotation for ${q.customerName || 'customer'}`
    + `${q.projectName ? ` — ${q.projectName}` : ''}`
    + `${q.plotNumber ? `, Plot ${q.plotNumber}` : ''}`;

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name, text });
      return 'shared';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelled';
      /* anything else: fall through to download + WhatsApp link */
    }
  }

  const to = waNumber(q.mobileNumber);
  window.open(
    `https://wa.me/${to}?text=${encodeURIComponent(`${text}\n(PDF attached)`)}`,
    '_blank', 'noopener',
  );
  downloadPdfFile(file);
  return 'downloaded';
}
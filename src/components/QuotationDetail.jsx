import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

import { inr, plain, shortDate } from './HomeParts';
import { ACCENT, HAIR, MONO, PANEL, SANS } from '../theme/tokens';
import {
  printQuotation, previewQuotation, quotationPdf, downloadPdfFile, shareQuotationPdf,
} from '../lib/quotationHtml';
import { deleteQuotation } from '../services/Quotationservice';

/**
 * The quotation itself. Print hands the same record to quotationHtml,
 * so the sheet on screen and the sheet on paper cannot drift apart.
 * Printing lives here, not on the card, so the figures get read once
 * before a sheet with the customer's name on it comes out.
 */

const GREEN = '#8CC98F';

/* Kept outside QuotationDetail so they are not re-created every render. */
function Row({ label, value, strong, auto }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', gap: 12,
      padding: '9px 0', borderBottom: `1px solid ${HAIR}`,
      fontFamily: MONO, fontSize: strong ? 14 : 13,
      fontWeight: strong ? 700 : 500,
      color: strong ? ACCENT : auto ? GREEN : '#D5DBE2',
    }}>
      <span>{label}</span><span>{inr.format(value || 0)}</span>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div style={{ marginTop: 18 }}>
      <div style={{
        fontFamily: SANS, fontSize: 12, color: '#8B96A3', fontWeight: 700,
        letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: 4,
      }}>
        {title}
      </div>
      {children}
    </div>
  );
}

function Fact({ label, value }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{
        fontFamily: SANS, fontSize: 10, letterSpacing: '0.12em',
        textTransform: 'uppercase', color: '#6F7A87', marginBottom: 3,
      }}>
        {label}
      </div>
      <div style={{
        fontFamily: MONO, fontSize: 13, color: '#EFEAE0', wordBreak: 'break-word',
      }}>
        {value || '—'}
      </div>
    </div>
  );
}

const fmt = (d) => (d ? shortDate.format(d) : '—');

export default function QuotationDetail({
  quotation: q, isAdmin = false, onClose, onEdit, onDeleted,
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pdf, setPdf] = useState(null);          // File, built in the background
  const [pdfState, setPdfState] = useState('building'); // building | ready | failed
  const [note, setNote] = useState('');

  /* Build the PDF as soon as the quotation opens, so Share can open the
     share sheet straight from the tap (browsers refuse it after a wait). */
  useEffect(() => {
    let alive = true;
    setPdf(null);
    setPdfState('building');
    quotationPdf(q)
      .then((file) => { if (alive) { setPdf(file); setPdfState('ready'); } })
      .catch((e) => {
        // eslint-disable-next-line no-console
        console.warn('[QuotationDetail] PDF failed', e);
        if (alive) setPdfState('failed');
      });
    return () => { alive = false; };
  }, [q]);

  const download = () => {
    if (!pdf) return;
    setErr('');
    downloadPdfFile(pdf);
    setNote('PDF downloaded.');
  };

  const share = async () => {
    if (!pdf) return;
    setErr('');
    setNote('');
    const r = await shareQuotationPdf(q, pdf);
    if (r === 'downloaded') {
      setNote('PDF downloaded — attach it in the WhatsApp chat that just opened.');
    }
  };

  /* older records have no saved EMI amount, so work it out */
  const emi = q.emiAmount
    || (q.emiMonths ? Math.round((q.loanAmount || 0) / q.emiMonths) : 0);

  const print = () => {
    if (!printQuotation(q)) {
      setErr('The print window was blocked. Allow pop-ups for this site.');
    }
  };

  const preview = () => {
    if (!previewQuotation(q)) {
      setErr('The preview window was blocked. Allow pop-ups for this site.');
    }
  };

  const remove = async () => {
    if (!q.id) return;
    setBusy(true);
    try {
      await deleteQuotation(q.id);
      if (onDeleted) onDeleted(q.id);
      onClose();
    } catch (e) {
      setBusy(false);
      setErr(e?.message || 'Could not delete this quotation.');
    }
  };

  const btn = {
    padding: '13px 20px', borderRadius: 8, fontFamily: SANS, fontSize: 14,
    letterSpacing: '0.08em', textTransform: 'uppercase', cursor: 'pointer',
    touchAction: 'manipulation',
  };

  return (
    <div
      onClick={onClose}
      role="presentation"
      style={{
        position: 'fixed', inset: 0, background: 'rgba(8,11,15,0.78)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 16, zIndex: 40,
      }}
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={`Quotation for ${q.customerName}`}
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        style={{
          width: '100%', maxWidth: 560, background: PANEL, border: `1px solid ${HAIR}`,
          borderRadius: 14, padding: 20, maxHeight: '90vh', overflowY: 'auto',
          WebkitOverflowScrolling: 'touch', boxSizing: 'border-box',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{
              fontFamily: SANS, fontSize: 10, letterSpacing: '0.16em',
              textTransform: 'uppercase', color: '#6F7A87',
            }}>
              Quotation{q.id ? ` · ${q.id.slice(0, 8).toUpperCase()}` : ''}
            </div>
            <div style={{
              fontFamily: SANS, fontSize: 24, color: ACCENT, fontWeight: 700,
              letterSpacing: '0.02em', marginTop: 2, wordBreak: 'break-word',
            }}>
              {q.customerName || 'Unnamed customer'}
            </div>
            <div style={{ fontFamily: MONO, fontSize: 12, color: '#8B96A3', marginTop: 4 }}>
              {q.projectName} · Plot {q.plotNumber} · {fmt(q.quotationDate)}
            </div>
          </div>
          <button
            type="button" onClick={onClose} aria-label="Close"
            style={{
              background: 'none', border: 'none', color: '#8B96A3',
              fontSize: 22, lineHeight: 1, cursor: 'pointer', padding: 4,
            }}
          >
            ×
          </button>
        </div>

        <Section title="Details">
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: 12, padding: '12px 14px', background: '#0D1117',
            border: `1px solid ${HAIR}`, borderRadius: 10,
          }}>
            <Fact label="Mouza" value={q.mouza} />
            <Fact label="Khasra" value={q.khasra} />
            <Fact label="Plot no." value={q.plotNumber} />
            <Fact label="Plot size" value={`${plain.format(q.plotSize)} sq ft`} />
            <Fact label="Rate" value={`${inr.format(q.ratePerSqFt)}/sq ft`} />
            <Fact label="Prepared by" value={q.createdByName} />
            {q.address && <Fact label="Address" value={q.address} />}
          </div>
        </Section>

        <Section title="Payment">
          <Row label="Total payment" value={q.totalPlotAmount} strong />
          <Row label={`Down payment (${Math.round(q.downPaymentPercent || 20)}%)`} value={q.downPayment} auto />
          <Row label="Balance payment" value={q.loanAmount} strong />
        </Section>

        <Section title="EMI">
          <Row label={`EMI (${q.emiMonths || 35} months)`} value={emi} auto />
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
            gap: 12, padding: '12px 14px', marginTop: 10, background: '#0D1117',
            border: `1px solid ${HAIR}`, borderRadius: 10,
          }}>
            <Fact label="EMI date" value={`${q.emiDay || 20}th of every month`} />
            <Fact label="First EMI" value={fmt(q.firstEmiDate)} />
            <Fact label="Last EMI" value={fmt(q.lastEmiDate)} />
            <Fact label="Sale deed" value={fmt(q.saleDeederDate)} />
          </div>
        </Section>

        {note && !err && (
          <div style={{ fontFamily: MONO, fontSize: 12, color: GREEN, marginTop: 12 }}>
            {note}
          </div>
        )}
        {pdfState === 'failed' && (
          <div style={{ fontFamily: MONO, fontSize: 12, color: '#E68A72', marginTop: 12 }}>
            Could not make the PDF here. Use Print / PDF and choose “Save as PDF”.
          </div>
        )}

        {err && (
          <div style={{ fontFamily: MONO, fontSize: 12, color: '#E68A72', marginTop: 12 }}>
            {err}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
          <button
            type="button" onClick={print}
            style={{
              ...btn, flex: '1 1 170px', border: 'none',
              background: ACCENT, color: '#141820', fontWeight: 700, letterSpacing: '0.1em',
            }}
          >
            Print / PDF
          </button>
          <button
            type="button" onClick={share} disabled={!pdf}
            style={{
              ...btn, flex: '1 1 170px', border: 'none',
              background: '#25D366', color: '#0B1F12', fontWeight: 700,
              letterSpacing: '0.08em', opacity: pdf ? 1 : 0.6,
              cursor: pdf ? 'pointer' : 'progress',
            }}
          >
            {pdfState === 'building' ? 'Preparing PDF…' : 'Share on WhatsApp'}
          </button>
          <button
            type="button" onClick={download} disabled={!pdf}
            style={{
              ...btn, flex: '0 1 150px', background: 'transparent',
              border: `1px solid ${HAIR}`, color: '#B7C0CA',
              opacity: pdf ? 1 : 0.6, cursor: pdf ? 'pointer' : 'progress',
            }}
          >
            Download PDF
          </button>
          <button
            type="button" onClick={preview}
            style={{
              ...btn, flex: '0 1 130px', background: 'transparent',
              border: `1px solid ${HAIR}`, color: '#B7C0CA',
            }}
          >
            Preview
          </button>
          {onEdit && (
            <button
              type="button" onClick={() => onEdit(q)}
              style={{
                ...btn, flex: '0 1 110px', background: 'transparent',
                border: `1px solid ${HAIR}`, color: '#B7C0CA',
              }}
            >
              Edit
            </button>
          )}
          {isAdmin && q.id && (
            <button
              type="button"
              onClick={confirmDelete ? remove : () => setConfirmDelete(true)}
              disabled={busy}
              style={{
                ...btn, flex: '0 1 130px', background: 'transparent',
                border: '1px solid rgba(230,138,114,0.5)', color: '#E68A72',
              }}
            >
              {busy ? 'Deleting…' : confirmDelete ? 'Confirm delete' : 'Delete'}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
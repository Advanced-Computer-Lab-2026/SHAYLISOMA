import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import { TIMEZONE } from '../constants/rules.js';

dayjs.extend(utc);
dayjs.extend(timezone);
const date = (value) => dayjs(value).tz(TIMEZONE).format('D MMM YYYY, HH:mm') + ' (Cairo)';
const money = (value) =>
  'EGP ' +
  Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// REQ-94: render the same authorized record used by the on-screen document; no financial writes.
export function createSettlementDocumentPdf(data) {
  const doc = new jsPDF();
  doc.setProperties({ title: data.title, subject: 'Extra-hours settlement confirmation' });
  doc.setFontSize(18);
  doc.text('Advisa', 14, 18);
  doc.setFontSize(14);
  doc.text(data.title, 14, 28);
  const rows = [
    ['Student', data.student.fullName ?? '-'],
    ['Student ID', data.student.studentId ?? '-'],
    ['Request', String(data.request)],
    ['Document reference', data.reference],
  ];
  if (data.kind === 'PAID_RECEIPT') {
    rows.push(
      ['Status', 'Paid'],
      ['Amount paid', money(data.amount)],
      ['Payment method', data.method === 'WALLET' ? 'Wallet' : 'Stripe Test Mode'],
      ['Transaction reference', data.transactionReference],
      ['Payment date', date(data.paidAt)],
    );
  } else {
    rows.push(
      ['Status', 'Outstanding'],
      ['Amount due', money(data.amount)],
      ['University installment', data.installment.reference],
      ['Installment due date', date(data.installment.dueAt)],
      ['Confirmation date', date(data.confirmedAt)],
    );
  }
  autoTable(doc, {
    startY: 36,
    head: [['Detail', 'Value']],
    body: rows,
    theme: 'plain',
    styles: { fontSize: 10, cellPadding: 3, overflow: 'linebreak' },
    columnStyles: { 0: { cellWidth: 50 } },
    margin: { left: 14, right: 14, bottom: 24 },
  });
  if (data.kind === 'DEFERRED_CONFIRMATION') {
    let y = doc.lastAutoTable.finalY + 10;
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    doc.setFontSize(10);
    doc.text('Amount remains due with the specified university installment.', 14, y);
  }
  return Buffer.from(doc.output('arraybuffer'));
}

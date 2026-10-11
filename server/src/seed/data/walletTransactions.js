// Owner: Person 2 (Req 89). Wallet history for several Advising Students. Real refunds and
// payments arrive in Sprint 2 (Reqs 91, 102); until then relatedId points at no stored document.
import mongoose from 'mongoose';
import { WALLET_TX_TYPES } from '../../constants/enums.js';
import { User } from '../../models/User.js';
import { WalletTransaction } from '../../models/WalletTransaction.js';
import { demoTerm } from './calendar.js';

const { CREDIT, DEBIT } = WALLET_TX_TYPES;
// The Summer term just before the current Winter term
const SUMMER = `Summer ${demoTerm.startYear}`;
const daysAgo = (days) => new Date(Date.now() - days * 24 * 3600 * 1000);

// Per student email, oldest first, so each balanceAfter follows from the one before it.
// [type, amount (EGP), reason, relatedModel, daysAgo]. One extra credit hour costs EGP 800.
// The notifications seeder announces each student's latest movements from this list.
export const WALLET_HISTORIES = {
  // Farida Samir: the main demo account, ends at EGP 1,400
  'advising.student.demo@student.guc.edu.eg': [
    [CREDIT, 1200, `Balance carried over from ${SUMMER}`, null, 75],
    [DEBIT, 800, `Payment for 1 extra credit hour (${SUMMER})`, 'Payment', 70],
    [CREDIT, 2000, 'Refund for a cancelled extra-hours request', 'ExtraHoursRequest', 20],
    [DEBIT, 1600, 'Payment for 2 extra credit hours', 'Payment', 12],
    [CREDIT, 400, 'Refund of the late-registration fee', 'Payment', 6],
    [DEBIT, 800, 'Deferred charge settled from the first installment', 'DeferredCharge', 4],
    [CREDIT, 1000, 'Refund for a removed extra credit hour', 'ExtraHoursRequest', 1],
  ],
  // Amr Wael: awaiting a payment choice, has enough to pay from the wallet
  'amr.wael.demo@student.guc.edu.eg': [
    [CREDIT, 2400, 'Refund for a cancelled extra-hours request', 'ExtraHoursRequest', 40],
    [DEBIT, 1600, 'Payment for 2 extra credit hours', 'Payment', 33],
    [CREDIT, 800, 'Refund for a course dropped before the deadline', 'ExtraHoursRequest', 2],
  ],
  // Seif Nader: ready to process, just paid
  'seif.nader.demo@student.guc.edu.eg': [
    [CREDIT, 1600, 'Refund for a removed extra credit hour', 'ExtraHoursRequest', 25],
    [DEBIT, 1600, 'Payment for 2 extra credit hours', 'Payment', 3],
  ],
  // Mariam Tarek: processed schedule
  'mariam.tarek.demo@student.guc.edu.eg': [
    [CREDIT, 800, 'Refund for a cancelled extra-hours request', 'ExtraHoursRequest', 50],
    [CREDIT, 1200, 'Refund of an overpayment', 'Payment', 35],
    [DEBIT, 800, 'Payment for 1 extra credit hour', 'Payment', 15],
  ],
  // Noha Emad: pending approval
  'noha.emad.demo@student.guc.edu.eg': [
    [CREDIT, 1600, 'Refund for a cancelled extra-hours request', 'ExtraHoursRequest', 10],
    [DEBIT, 800, 'Payment for 1 extra credit hour', 'Payment', 2],
  ],
  // Dina Ashraf: deferred to the next installment
  'dina.ashraf.demo@student.guc.edu.eg': [
    [CREDIT, 400, 'Refund of the late-registration fee', 'Payment', 18],
  ],
  // Mostafa Adel: reviewing his schedule
  'mostafa.adel.demo@student.guc.edu.eg': [
    [CREDIT, 800, 'Refund of a duplicate payment', 'Payment', 7],
  ],
};

export const walletTransactionsSeeder = {
  name: 'Wallet transactions',
  async run({ users }) {
    const docs = [];
    let studentCount = 0;

    for (const [email, history] of Object.entries(WALLET_HISTORIES)) {
      const student = users.demoStudents.find((u) => u.email === email);
      if (!student) continue; // a teammate renamed or removed this demo student
      studentCount += 1;

      let balance = 0;
      for (const [type, amount, reason, relatedModel, days] of history) {
        balance += type === CREDIT ? amount : -amount;
        docs.push({
          student: student._id,
          type,
          amount,
          reason,
          relatedModel,
          relatedId: relatedModel ? new mongoose.Types.ObjectId() : null,
          balanceAfter: balance,
          createdAt: daysAgo(days),
        });
      }
      // The stored balance must match the last transaction's balanceAfter
      await User.updateOne({ _id: student._id }, { 'studentProfile.walletBalance': balance });
    }

    await WalletTransaction.create(docs);
    return `${docs.length} transactions for ${studentCount} Advising Students`;
  },
};

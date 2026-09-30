// Owner: Person 2 (Req 89). Wallet history for the demo Advising Student. Real refunds and
// payments arrive in Sprint 2 (Reqs 91, 102); until then relatedId points at no stored document.
import mongoose from 'mongoose';
import { STUDENT_TYPES, WALLET_TX_TYPES } from '../../constants/enums.js';
import { User } from '../../models/User.js';
import { WalletTransaction } from '../../models/WalletTransaction.js';

const daysAgo = (days) => new Date(Date.now() - days * 24 * 3600 * 1000);

// Oldest first, so each balanceAfter follows from the one before it
const HISTORY = [
  [
    WALLET_TX_TYPES.CREDIT,
    2000,
    'Refund for a cancelled extra-hours request',
    'ExtraHoursRequest',
    20,
  ],
  [WALLET_TX_TYPES.DEBIT, 1600, 'Payment for 2 extra credit hours', 'Payment', 12],
  [WALLET_TX_TYPES.CREDIT, 1000, 'Refund for a removed extra credit hour', 'ExtraHoursRequest', 1],
];

export const walletTransactionsSeeder = {
  name: 'Wallet transactions',
  async run({ users }) {
    const student = users.demoStudents.find(
      (u) => u.studentProfile?.studentType === STUDENT_TYPES.ADVISING,
    );

    let balance = 0;
    const docs = HISTORY.map(([type, amount, reason, relatedModel, days]) => {
      balance += type === WALLET_TX_TYPES.CREDIT ? amount : -amount;
      return {
        student: student._id,
        type,
        amount,
        reason,
        relatedModel,
        relatedId: new mongoose.Types.ObjectId(),
        balanceAfter: balance,
        createdAt: daysAgo(days),
      };
    });

    await WalletTransaction.create(docs);
    // The stored balance must match the last transaction's balanceAfter
    await User.updateOne({ _id: student._id }, { 'studentProfile.walletBalance': balance });
    return `${docs.length} transactions, balance EGP ${balance} for ${student.fullName}`;
  },
};

import { User } from '../models/User.js';
import { WalletTransaction } from '../models/WalletTransaction.js';
import { AppError } from '../utils/AppError.js';
import { paginate } from '../utils/query.js';

/** REQ-89: the Advising Student's current wallet balance (EGP). */
export async function getMyBalance(studentId) {
  const student = await User.findById(studentId).select('studentProfile.walletBalance');
  if (!student) throw new AppError(404, 'Wallet not found');
  return { balance: student.studentProfile?.walletBalance ?? 0 };
}

/**
 * REQ-89: refund credits and payment debits, newest first. Each one keeps its amount, date,
 * related request or payment and the balance right after it. Filtered by `student`, so a student
 * only ever sees their own wallet.
 */
export async function listMyTransactions(studentId, query) {
  return paginate(
    WalletTransaction,
    { student: studentId },
    { query: { ...query, sort: '-createdAt' } },
  );
}

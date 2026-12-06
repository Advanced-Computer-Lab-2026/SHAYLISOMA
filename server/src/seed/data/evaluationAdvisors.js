import bcrypt from 'bcryptjs';
import { ROLES } from '../../constants/enums.js';
import { User } from '../../models/User.js';

// REQ-11–15: an active advising-system member with no assigned students.
export const evaluationAdvisorsSeeder = {
  name: 'Evaluation advisors',
  async run({ password }) {
    await User.create({
      fullName: 'Evaluation Demo Advisor',
      email: 'advisor.evaluation.demo@guc.edu.eg',
      passwordHash: await bcrypt.hash(password, 10),
      role: ROLES.ADVISOR,
      isActive: true,
      advisorProfile: { isInAdvisingSystem: true, addedAt: new Date(), removedAt: null },
    });
    return 'Evaluation Demo Advisor, in the advising system with no assigned students';
  },
};

import * as profileService from '../services/profile.service.js';

// REQ-4: always the logged-in user's own id, never one from the URL (ownership check)
export async function getMyProfile(req, res) {
  const profile = await profileService.getMyProfile(req.user._id);
  res.json({ data: profile });
}

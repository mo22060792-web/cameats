import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import * as auth from '../controllers/auth.controller';

const router = Router();

router.post('/register', auth.register);
router.post('/login', auth.login);
router.post('/logout', authenticate, auth.logout);
router.get('/me', authenticate, auth.getMe);
router.patch('/me', authenticate, auth.updateProfile);
router.post('/change-password', authenticate, auth.changePassword);

export default router;

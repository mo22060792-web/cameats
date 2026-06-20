import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import * as ctrl from '../controllers/order.controller';

const router = Router();

router.post('/', authenticate, ctrl.createOrder);
router.get('/my', authenticate, ctrl.getMyOrders);
router.get('/:id', authenticate, ctrl.getOrder);
router.patch('/:id/status', authenticate, ctrl.updateOrderStatus);
router.post('/:id/cancel', authenticate, ctrl.cancelOrder);
router.post('/:id/review', authenticate, ctrl.submitReview);

export default router;

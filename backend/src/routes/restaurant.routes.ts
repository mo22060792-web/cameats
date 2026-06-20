import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as ctrl from '../controllers/restaurant.controller';

const router = Router();

// Public
router.get('/', ctrl.listRestaurants);
router.get('/:id', ctrl.getRestaurant);

// Restaurant owner
router.post('/', authenticate, authorize('RESTAURANT_OWNER'), ctrl.createRestaurant);
router.patch('/:id', authenticate, authorize('RESTAURANT_OWNER'), ctrl.updateRestaurant);
router.post('/toggle-open', authenticate, authorize('RESTAURANT_OWNER'), ctrl.toggleOpen);
router.get('/my/orders', authenticate, authorize('RESTAURANT_OWNER'), ctrl.getRestaurantOrders);

// Menu management
router.post('/my/categories', authenticate, authorize('RESTAURANT_OWNER'), ctrl.addCategory);
router.post('/my/items', authenticate, authorize('RESTAURANT_OWNER'), ctrl.addMenuItem);
router.patch('/my/items/:itemId', authenticate, authorize('RESTAURANT_OWNER'), ctrl.updateMenuItem);
router.delete('/my/items/:itemId', authenticate, authorize('RESTAURANT_OWNER'), ctrl.deleteMenuItem);

export default router;

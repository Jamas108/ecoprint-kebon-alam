// server/routes/orderRoutes.js
const express = require('express');
const {
  createOrder,
  checkoutFromCart,
  getMyOrders,
  getOrders,
  getOrder,
  updateOrderStatus,
  updateOrderPayment,
  deleteOrder,
  userUpdateOrderStatus // Add this import
} = require('../controllers/orderController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// User routes
router.use(protect);
router.route('/').post(createOrder);
router.route('/checkout').post(checkoutFromCart);
router.route('/myorders').get(getMyOrders);
router.route('/:id').get(getOrder);
router.route('/:id/payment').put(updateOrderPayment);
router.route('/:id/status').put(userUpdateOrderStatus); // Add this route for users to update status

// Admin routes
router.use(authorize('admin'));
router.route('/').get(getOrders);
router.route('/:id')
  .put(updateOrderStatus)
  .delete(deleteOrder);

module.exports = router;
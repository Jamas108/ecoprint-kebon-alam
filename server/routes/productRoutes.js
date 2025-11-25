// server/routes/productRoutes.js
const express = require('express');
const {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadProductImages
} = require('../controllers/productController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Public routes
router.route('/').get(getProducts);
router.route('/:id').get(getProduct);

// Admin routes
router.use(protect);
router.use(authorize('admin'));

router.route('/').post(createProduct);
router.route('/:id').put(updateProduct).delete(deleteProduct);
router.route('/upload').post(uploadProductImages);

module.exports = router;
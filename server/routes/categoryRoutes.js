// server/routes/categoryRoutes.js
const express = require('express');
const {
  getCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
  uploadCategoryImage,
  getCategoriesForSelect
} = require('../controllers/categoryController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Public routes
router.route('/').get(getCategories);
router.route('/select').get(getCategoriesForSelect);
router.route('/:id').get(getCategory);

// Admin routes
router.use(protect);
router.use(authorize('admin'));

router.route('/').post(createCategory);
router.route('/:id').put(updateCategory).delete(deleteCategory);
router.route('/upload').post(uploadCategoryImage);

module.exports = router;
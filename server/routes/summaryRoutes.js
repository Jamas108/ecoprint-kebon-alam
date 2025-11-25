// server/routes/summaryRoutes.js
const express = require('express');
const {
  getPurchaseSummary,
  exportOrdersToExcel
} = require('../controllers/summaryController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Protect all routes
router.use(protect);
router.use(authorize('admin'));

// Summary routes
router.route('/').get(getPurchaseSummary);
router.route('/export').get(exportOrdersToExcel);

module.exports = router;
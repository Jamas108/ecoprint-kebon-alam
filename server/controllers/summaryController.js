// server/controllers/summaryController.js
const Order = require('../models/orderModel');
const Excel = require('exceljs');

// @desc    Get purchase summary
// @route   GET /api/summary
// @access  Private/Admin
exports.getPurchaseSummary = async (req, res) => {
  try {
    // Parse query params for filtering
    const { startDate, endDate, status } = req.query;
    
    // Build filter object
    const filter = {};
    
    // Add date range filter if provided
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) {
        // Set endDate to end of day
        const endOfDay = new Date(endDate);
        endOfDay.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = endOfDay;
      }
    }
    
    // Add status filter if provided
    if (status && status !== 'all') {
      filter.status = status;
    }
    
    // Fetch orders with filters
    const orders = await Order.find(filter)
      .populate('user', 'nama email')
      .populate({
        path: 'orderItems.product',
        select: 'name price images'
      })
      .sort({ createdAt: -1 });
    
    // Calculate summary statistics
    const totalOrders = orders.length;
    const totalRevenue = orders.reduce((sum, order) => sum + (order.totalPrice || 0), 0);
    const totalItemsSold = orders.reduce((sum, order) => {
      return sum + order.orderItems.reduce((itemSum, item) => itemSum + item.quantity, 0);
    }, 0);
    
    // Group by status
    const ordersByStatus = {
      pending: orders.filter(order => order.status === 'pending').length,
      processed: orders.filter(order => order.status === 'processed').length,
      shipped: orders.filter(order => order.status === 'shipped').length,
      delivered: orders.filter(order => order.status === 'delivered').length,
      cancelled: orders.filter(order => order.status === 'cancelled').length
    };
    
    res.status(200).json({
      success: true,
      data: {
        orders,
        summary: {
          totalOrders,
          totalRevenue,
          totalItemsSold,
          ordersByStatus
        }
      }
    });
  } catch (error) {
    console.error('Summary error:', error);
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};

// @desc    Export orders to Excel
// @route   GET /api/summary/export
// @access  Private/Admin
exports.exportOrdersToExcel = async (req, res) => {
  try {
    // Check if user is authenticated and is an admin
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Tidak diizinkan mengakses rute ini'
      });
    }

    // Parse query params for filtering (same as getPurchaseSummary)
    const { startDate, endDate, status } = req.query;
    
    // Build filter object
    const filter = {};
    
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const endOfDay = new Date(endDate);
        endOfDay.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = endOfDay;
      }
    }
    
    if (status && status !== 'all') {
      filter.status = status;
    }
    
    // Fetch orders with filters
    const orders = await Order.find(filter)
      .populate('user', 'nama email')
      .populate({
        path: 'orderItems.product',
        select: 'name price'
      })
      .sort({ createdAt: -1 });
    
    // Create Excel workbook and worksheet
    const workbook = new Excel.Workbook();
    const worksheet = workbook.addWorksheet('Purchase Summary');
    
    // Add headers
    worksheet.columns = [
      { header: 'Order ID', key: 'id', width: 15 },
      { header: 'Date', key: 'date', width: 20 },
      { header: 'Customer', key: 'customer', width: 25 },
      { header: 'Phone', key: 'phone', width: 15 },
      { header: 'Products', key: 'products', width: 40 },
      { header: 'Total Amount', key: 'total', width: 15 },
      { header: 'Status', key: 'status', width: 15 }
    ];
    
    // Style the header row
    worksheet.getRow(1).font = { bold: true };
    
    // Add data rows
    orders.forEach(order => {
      const productsList = order.orderItems.map(item => 
        `${item.quantity}x ${item.product?.name || 'Product'} (Rp ${item.price?.toLocaleString('id-ID') || '0'})`
      ).join(', ');
      
      worksheet.addRow({
        id: order._id,
        date: order.createdAt.toLocaleString('id-ID'),
        customer: order.user?.nama || order.name || 'N/A',
        phone: order.noTelepon || 'N/A',
        products: productsList,
        total: `Rp ${order.totalPrice?.toLocaleString('id-ID') || '0'}`,
        status: order.status
      });
    });
    
    // Add summary section
    worksheet.addRow([]);
    worksheet.addRow(['Summary']);
    worksheet.getRow(worksheet.rowCount).font = { bold: true };
    
    // Calculate summary data
    const totalOrders = orders.length;
    const totalRevenue = orders.reduce((sum, order) => sum + (order.totalPrice || 0), 0);
    const totalItemsSold = orders.reduce((sum, order) => {
      return sum + order.orderItems.reduce((itemSum, item) => itemSum + item.quantity, 0);
    }, 0);
    
    // Add summary rows
    worksheet.addRow(['Total Orders:', totalOrders]);
    worksheet.addRow(['Total Revenue:', `Rp ${totalRevenue.toLocaleString('id-ID')}`]);
    worksheet.addRow(['Total Items Sold:', totalItemsSold]);
    worksheet.addRow([]);
    
    // Status breakdown
    worksheet.addRow(['Status Breakdown']);
    worksheet.getRow(worksheet.rowCount).font = { bold: true };
    
    const ordersByStatus = {
      pending: orders.filter(order => order.status === 'pending').length,
      processed: orders.filter(order => order.status === 'processed').length,
      shipped: orders.filter(order => order.status === 'shipped').length,
      delivered: orders.filter(order => order.status === 'delivered').length,
      cancelled: orders.filter(order => order.status === 'cancelled').length
    };
    
    Object.entries(ordersByStatus).forEach(([status, count]) => {
      worksheet.addRow([`${status.charAt(0).toUpperCase() + status.slice(1)}:`, count]);
    });
    
    // Set response headers
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=purchase_summary_${new Date().toISOString().split('T')[0]}.xlsx`
    );
    
    // Write to response
    await workbook.xlsx.write(res);
    res.end();
    
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({
      success: false,
      message: 'Error exporting data to Excel'
    });
  }
};
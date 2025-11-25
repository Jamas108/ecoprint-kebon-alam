// server/controllers/orderController.js (Updated)
const Order = require('../models/orderModel');
const Product = require('../models/productModel');
const Cart = require('../models/cartModel');
const path = require('path');
const fs = require('fs');

// @desc    Create new order from product detail page
// @route   POST /api/orders
// @access  Private
exports.createOrder = async (req, res) => {
  try {
    const { productId, quantity, name, noTelepon, alamat, notes } = req.body;

    // Check if product exists and has enough stock
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produk tidak ditemukan'
      });
    }

    if (product.stock < quantity) {
      return res.status(400).json({
        success: false,
        message: 'Stok produk tidak mencukupi'
      });
    }

    // Calculate item price and total
    const itemPrice = product.price;
    const subtotal = itemPrice * quantity;
    
    // Determine shipping fee (free over 300,000)
    const totalPrice = subtotal;

    // Create order with a single order item
    const order = await Order.create({
      user: req.user.id,
      orderItems: [{
        product: productId,
        quantity,
        price: itemPrice
      }],
      name,
      noTelepon,
      alamat,
      totalPrice,
      notes: notes || '',
      status: 'pending',
    });

    // Update product stock
    product.stock -= quantity;
    await product.save();

    // Populate product info for response
    const populatedOrder = await Order.findById(order._id).populate({
      path: 'orderItems.product',
      select: 'name price images'
    });

    res.status(201).json({
      success: true,
      data: populatedOrder
    });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// @desc    Create new order from cart (checkout)
// @route   POST /api/orders/checkout
// @access  Private
exports.checkoutFromCart = async (req, res) => {
  try {
    const { name, noTelepon, alamat, notes } = req.body;
    
    // Get user's cart
    const cart = await Cart.findOne({ user: req.user.id }).populate('items.product');
    
    if (!cart || cart.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Keranjang belanja kosong'
      });
    }
    
    // Check stock availability for all items
    for (const item of cart.items) {
      if (item.product.stock < item.quantity) {
        return res.status(400).json({
          success: false,
          message: `Stok produk ${item.product.name} tidak mencukupi`
        });
      }
    }
    
    // Calculate subtotal
    let subtotal = 0;
    const orderItems = cart.items.map(item => {
      const itemTotal = item.product.price * item.quantity;
      subtotal += itemTotal;
      
      return {
        product: item.product._id,
        quantity: item.quantity,
        price: item.product.price
      };
    });
    
    // Determine shipping fee (free over 300,000)
    const totalPrice = subtotal;
    
    // Create order with all cart items
    const order = await Order.create({
      user: req.user.id,
      orderItems,
      name,
      noTelepon,
      alamat,
      totalPrice,
      notes: notes || '',
      status: 'pending',
    });
    
    // Update product stock for all items
    for (const item of cart.items) {
      await Product.findByIdAndUpdate(item.product._id, {
        $inc: { stock: -item.quantity }
      });
    }
    
    // Clear the user's cart
    cart.items = [];
    cart.totalPrice = 0;
    await cart.save();
    
    // Populate order details for response
    const populatedOrder = await Order.findById(order._id).populate({
      path: 'orderItems.product',
      select: 'name price images'
    });
    
    res.status(201).json({
      success: true,
      data: populatedOrder
    });
  } catch (error) {
    console.error('Checkout error:', error);
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// @desc    Update order with payment proof
// @route   PUT /api/orders/:id/payment
// @access  Private
exports.updateOrderPayment = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan'
      });
    }

    // Check if order belongs to user
    if (order.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Tidak diizinkan mengakses pesanan ini'
      });
    }

    // Check if bukti pembayaran was uploaded
    if (!req.files || !req.files.buktiPembayaran) {
      return res.status(400).json({
        success: false,
        message: 'Bukti pembayaran harus diunggah'
      });
    }

    const file = req.files.buktiPembayaran;

    // Check file type
    if (!file.mimetype.startsWith('image')) {
      return res.status(400).json({
        success: false,
        message: 'File harus berupa gambar'
      });
    }

    // Check file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        message: 'Ukuran file tidak boleh melebihi 2MB'
      });
    }

    // Create custom filename
    const filename = `payment_${req.user.id}_${Date.now()}${path.parse(file.name).ext}`;

    // Create uploads directory if it doesn't exist
    const uploadDir = path.join(__dirname, '../public/uploads/payments');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    // Move file to upload directory
    await file.mv(path.join(uploadDir, filename));

    // Update order with payment proof and amount
    order.buktiPembayaran = `/uploads/payments/${filename}`;
    if (req.body.amountPaid) {
      order.amountPaid = req.body.amountPaid;
    }
    await order.save();

    const updatedOrder = await Order.findById(req.params.id).populate({
      path: 'orderItems.product',
      select: 'name price images'
    });

    res.status(200).json({
      success: true,
      data: updatedOrder
    });
  } catch (error) {
    console.error('Update payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// @desc    Get all orders for current user
// @route   GET /api/orders/myorders
// @access  Private
exports.getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user.id })
      .populate({
        path: 'orderItems.product',
        select: 'name price images'
      })
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: orders.length,
      data: orders
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};

// @desc    Get all orders (admin)
// @route   GET /api/orders
// @access  Private/Admin
exports.getOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('user', 'nama email')
      .populate({
        path: 'orderItems.product',
        select: 'name price images'
      })
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: orders.length,
      data: orders
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};

// @desc    Get single order
// @route   GET /api/orders/:id
// @access  Private
exports.getOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('user', 'nama email')
      .populate({
        path: 'orderItems.product',
        select: 'name price images description'
      });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan'
      });
    }

    // Check if order belongs to user or user is admin
    if (order.user._id.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Tidak diizinkan mengakses pesanan ini'
      });
    }

    res.status(200).json({
      success: true,
      data: order
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};

// @desc    Update order status (admin)
// @route   PUT /api/orders/:id
// @access  Private/Admin
exports.updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'Status harus diisi'
      });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan'
      });
    }

    order.status = status;
    await order.save();

    const updatedOrder = await Order.findById(req.params.id)
      .populate('user', 'nama email')
      .populate({
        path: 'orderItems.product',
        select: 'name price images'
      });

    res.status(200).json({
      success: true,
      data: updatedOrder
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};

exports.deleteOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan'
      });
    }

    // If the order has items, restore the product stock
    if (order.orderItems && order.orderItems.length > 0) {
      for (const item of order.orderItems) {
        // Find the product and increase its stock by the quantity ordered
        await Product.findByIdAndUpdate(
          item.product,
          { $inc: { stock: item.quantity } },
          { new: true }
        );
      }
    }

    // Delete any payment proof file if it exists
    if (order.buktiPembayaran) {
      const filePath = path.join(
        __dirname, 
        '../public', 
        order.buktiPembayaran.startsWith('/') ? order.buktiPembayaran.substring(1) : order.buktiPembayaran
      );
      
      // Check if file exists before attempting to delete
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    // Delete the order
    await order.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Pesanan berhasil dihapus'
    });
  } catch (error) {
    console.error('Delete order error:', error);
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// Handle order delivered confirmation
const handleConfirmDelivery = async (orderId) => {
  try {
    setConfirmingDelivery(orderId);
    
    // Use the correct endpoint for user status update
    const response = await fetch(`http://localhost:9500/api/orders/${orderId}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      },
      body: JSON.stringify({
        status: 'delivered'
      })
    });
    
    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || 'Failed to update order status');
    }
    
    const data = await response.json();
    
    // Update the orders list with the updated order
    setOrders(orders.map(order => 
      order._id === orderId ? data.data : order
    ));
    
    toast.success('Pesanan telah dikonfirmasi diterima!');
    setConfirmingDelivery(null);
  } catch (err) {
    console.error('Error confirming delivery:', err);
    toast.error(err.message || 'Gagal mengonfirmasi penerimaan pesanan');
    setConfirmingDelivery(null);
  }
};

// @desc    Update order status by user (only for delivered confirmation)
// @route   PUT /api/orders/:id/status
// @access  Private
exports.userUpdateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;

    // Only allow users to update to 'delivered' status
    if (status !== 'delivered') {
      return res.status(400).json({
        success: false,
        message: 'Pengguna hanya dapat mengubah status menjadi diterima'
      });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan'
      });
    }

    // Check if order belongs to the current user
    if (order.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Tidak diizinkan mengakses pesanan ini'
      });
    }

    // Check if current status is 'shipped'
    if (order.status !== 'shipped') {
      return res.status(400).json({
        success: false,
        message: 'Hanya pesanan dengan status dikirim yang dapat dikonfirmasi telah diterima'
      });
    }

    // Update the order status
    order.status = status;
    await order.save();

    const updatedOrder = await Order.findById(req.params.id)
      .populate({
        path: 'orderItems.product',
        select: 'name price images'
      });

    res.status(200).json({
      success: true,
      data: updatedOrder
    });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};
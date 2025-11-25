// server/models/orderModel.js
const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'Product'
  },
  quantity: {
    type: Number,
    required: true,
    min: 1
  },
  price: {
    type: Number,
    required: true
  }
});

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'User'
    },
    orderItems: [orderItemSchema],
    name: {
      type: String,
      required: [true, 'Nama penerima harus diisi']
    },
    noTelepon: {
      type: String,
      required: [true, 'Nomor telepon penerima harus diisi']
    },
    alamat: {
      type: String,
      required: [true, 'Alamat pengiriman harus diisi']
    },
    totalPrice: {
      type: Number,
      required: true
    },
    shippingFee: {
      type: Number,
      default: 0
    },
    amountPaid: {
      type: Number,
      default: 0
    },
    buktiPembayaran: {
      type: String
      // Not required initially, will be added later
    },
    status: {
      type: String,
      enum: ['pending', 'processed', 'shipped', 'delivered', 'cancelled'],
      default: 'pending'
    },
    notes: {
      type: String
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Order', orderSchema);
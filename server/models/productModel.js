// server/models/productModel.js
const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Nama produk harus diisi'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Deskripsi produk harus diisi'],
    },
    price: {
      type: Number,
      required: [true, 'Harga produk harus diisi'],
      min: 0,
    },
    originalPrice: {
      type: Number,
      min: 0,
    },
    discount: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    category: {
      type: String,
      required: [true, 'Kategori produk harus diisi'],
      ref: 'Category' // Reference to Category model using the slug
    },
    images: [
      {
        type: String,
        required: [true, 'Produk harus memiliki minimal satu gambar'],
      },
    ],
    features: [String],
    specifications: [
      {
        name: String,
        value: String,
      },
    ],
    tags: [String],
    stock: {
      type: Number,
      required: [true, 'Stok produk harus diisi'],
      min: 0,
      default: 0,
    },
    sku: {
      type: String,
      required: [true, 'SKU produk harus diisi'],
      unique: true,
      trim: true,
    },
    sustainabilityInfo: {
      type: String,
    },
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    featuredOrder: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Virtual for populating category data
productSchema.virtual('categoryInfo', {
  ref: 'Category',
  localField: 'category', // product.category (slug)
  foreignField: 'slug',    // category.slug
  justOne: true
});

module.exports = mongoose.model('Product', productSchema);
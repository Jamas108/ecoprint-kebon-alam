// server/controllers/productController.js
const Product = require('../models/productModel');
const Category = require('../models/categoryModel');
const path = require('path');
const fs = require('fs');

// @desc    Get all products
// @route   GET /api/products
// @access  Public
exports.getProducts = async (req, res) => {
  try {
    // Build query
    const query = {};

    // Filter active products for public API
    if (!req.query.includeInactive) {
      query.isActive = true;
    }

    // Filter by category if provided
    if (req.query.category) {
      query.category = req.query.category;
    }

    // Filter featured products if requested
    if (req.query.featured === 'true') {
      query.isFeatured = true;
    }

    // Execute query with sorting
    const products = await Product.find(query)
      .sort({ 
        ...(req.query.featured === 'true' ? { featuredOrder: 1 } : {}),
        createdAt: -1 
      })
      .populate('categoryInfo', 'name slug');

    res.status(200).json({
      success: true,
      count: products.length,
      data: products
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};

// @desc    Get single product
// @route   GET /api/products/:id
// @access  Public
exports.getProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate('categoryInfo', 'name slug');

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produk tidak ditemukan'
      });
    }

    res.status(200).json({
      success: true,
      data: product
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};

// @desc    Create new product
// @route   POST /api/products
// @access  Private/Admin
exports.createProduct = async (req, res) => {
  try {
    // Check if product with the same name already exists
    const existingProduct = await Product.findOne({ name: req.body.name });
    if (existingProduct) {
      return res.status(400).json({
        success: false,
        message: 'Produk dengan nama yang sama sudah ada'
      });
    }

    // Validate that the category exists
    if (req.body.category) {
      const category = await Category.findOne({ slug: req.body.category });
      if (!category) {
        return res.status(400).json({
          success: false,
          message: 'Kategori yang dipilih tidak valid'
        });
      }
    }

    // Check if this will be a featured product
    if (req.body.isFeatured) {
      // Count existing featured products
      const featuredCount = await Product.countDocuments({ isFeatured: true });
      
      if (featuredCount >= 3) {
        return res.status(400).json({
          success: false,
          message: 'Maksimal 3 produk unggulan yang diperbolehkan. Silakan hapus salah satu produk unggulan terlebih dahulu.'
        });
      }
      
      // Set the featured order to be the next number
      req.body.featuredOrder = featuredCount + 1;
    }

    // Create product
    const product = await Product.create(req.body);

    res.status(201).json({
      success: true,
      data: product
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// @desc    Update product
// @route   PUT /api/products/:id
// @access  Private/Admin
exports.updateProduct = async (req, res) => {
  try {
    let product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produk tidak ditemukan'
      });
    }

    // Check if updating to a name that already exists (excluding current product)
    if (req.body.name && req.body.name !== product.name) {
      const existingProduct = await Product.findOne({
        name: req.body.name,
        _id: { $ne: req.params.id }
      });

      if (existingProduct) {
        return res.status(400).json({
          success: false,
          message: 'Produk dengan nama yang sama sudah ada'
        });
      }
    }

    // Validate that the category exists if updating category
    if (req.body.category && req.body.category !== product.category) {
      const category = await Category.findOne({ slug: req.body.category });
      if (!category) {
        return res.status(400).json({
          success: false,
          message: 'Kategori yang dipilih tidak valid'
        });
      }
    }

    // Handle featured product logic
    if (req.body.isFeatured !== undefined) {
      // If product is being set as featured
      if (req.body.isFeatured && !product.isFeatured) {
        // Count existing featured products
        const featuredCount = await Product.countDocuments({ isFeatured: true });
        
        if (featuredCount >= 3) {
          return res.status(400).json({
            success: false,
            message: 'Maksimal 3 produk unggulan yang diperbolehkan. Silakan hapus salah satu produk unggulan terlebih dahulu.'
          });
        }
        
        // Set the featured order to be the next number
        req.body.featuredOrder = featuredCount + 1;
      } 
      // If product is being removed from featured
      else if (!req.body.isFeatured && product.isFeatured) {
        // Reset the featured order for this product
        req.body.featuredOrder = 0;
        
        // Update the order of other featured products
        await Product.updateMany(
          { featuredOrder: { $gt: product.featuredOrder } },
          { $inc: { featuredOrder: -1 } }
        );
      }
    }

    // Update product
    product = await Product.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    }).populate('categoryInfo', 'name slug');

    res.status(200).json({
      success: true,
      data: product
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// @desc    Delete product
// @route   DELETE /api/products/:id
// @access  Private/Admin
exports.deleteProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produk tidak ditemukan'
      });
    }

    // If this is a featured product, update the order of other featured products
    if (product.isFeatured) {
      await Product.updateMany(
        { featuredOrder: { $gt: product.featuredOrder } },
        { $inc: { featuredOrder: -1 } }
      );
    }

    await product.deleteOne();

    res.status(200).json({
      success: true,
      data: {}
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};

// @desc    Upload product images
// @route   POST /api/products/upload
// @access  Private/Admin
exports.uploadProductImages = async (req, res) => {
  try {
    // Check if file was uploaded
    if (!req.files || Object.keys(req.files).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Tidak ada file yang diunggah'
      });
    }

    // Get the file object - this matches what the frontend is sending
    const file = req.files.file;

    if (!file) {
      return res.status(400).json({
        success: false,
        message: 'File tidak ditemukan'
      });
    }

    // Check file type
    if (!file.mimetype.startsWith('image')) {
      return res.status(400).json({
        success: false,
        message: 'File harus berupa gambar'
      });
    }

    // Check file size (max 10 Mb)
    if (file.size > 2 * 10024 * 10024) {
      return res.status(400).json({
        success: false,
        message: 'Ukuran file tidak boleh melebihi 10 Mb'
      });
    }

    // Create custom filename
    const filename = `product_${Date.now()}${path.parse(file.name).ext}`;

    // Create uploads directory if it doesn't exist
    const uploadDir = path.join(__dirname, '../public/uploads/products');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    // Move file to upload directory
    await file.mv(path.join(uploadDir, filename));

    // Return success with the file path that will be stored in the database
    res.status(200).json({
      success: true,
      data: `/uploads/products/${filename}`
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Error uploading image',
      error: error.message
    });
  }
};
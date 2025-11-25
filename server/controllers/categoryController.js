// server/controllers/categoryController.js
const Category = require('../models/categoryModel');
const Product = require('../models/productModel');
const path = require('path');
const fs = require('fs');

// @desc    Get all categories
// @route   GET /api/categories
// @access  Public
exports.getCategories = async (req, res) => {
  try {
    // Build query
    const query = {};

    // Filter active categories for public API
    if (!req.query.includeInactive) {
      query.isActive = true;
    }

    // Execute query with sorting by order field
    const categories = await Category.find(query).sort({ order: 1, name: 1 });

    res.status(200).json({
      success: true,
      count: categories.length,
      data: categories
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};

// @desc    Get categories for dropdown selection
// @route   GET /api/categories/select
// @access  Public
exports.getCategoriesForSelect = async (req, res) => {
  try {
    // Only get active categories
    const categories = await Category.find({ isActive: true })
      .sort({ order: 1, name: 1 })
      .select('name slug _id');

    res.status(200).json({
      success: true,
      count: categories.length,
      data: categories
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};

// @desc    Get single category
// @route   GET /api/categories/:id
// @access  Public
exports.getCategory = async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Kategori tidak ditemukan'
      });
    }

    res.status(200).json({
      success: true,
      data: category
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};

// @desc    Create new category
// @route   POST /api/categories
// @access  Private/Admin
exports.createCategory = async (req, res) => {
  try {
    // Check if category with the same name already exists
    const existingCategory = await Category.findOne({ name: req.body.name });
    if (existingCategory) {
      return res.status(400).json({
        success: false,
        message: 'Kategori dengan nama yang sama sudah ada'
      });
    }

    // Create category
    const category = await Category.create(req.body);

    res.status(201).json({
      success: true,
      data: category
    });
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// @desc    Update category
// @route   PUT /api/categories/:id
// @access  Private/Admin
exports.updateCategory = async (req, res) => {
  try {
    let category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Kategori tidak ditemukan'
      });
    }

    // Check if updating to a name that already exists (excluding current category)
    if (req.body.name && req.body.name !== category.name) {
      const existingCategory = await Category.findOne({ 
        name: req.body.name,
        _id: { $ne: req.params.id }
      });
      
      if (existingCategory) {
        return res.status(400).json({
          success: false,
          message: 'Kategori dengan nama yang sama sudah ada'
        });
      }
    }

    // Update category
    category = await Category.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    res.status(200).json({
      success: true,
      data: category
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

// @desc    Delete category
// @route   DELETE /api/categories/:id
// @access  Private/Admin
exports.deleteCategory = async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Kategori tidak ditemukan'
      });
    }

    // Check if any products are using this category
    const productsUsingCategory = await Product.countDocuments({ category: category.slug });

    if (productsUsingCategory > 0) {
      return res.status(400).json({
        success: false,
        message: `Kategori ini sedang digunakan oleh ${productsUsingCategory} produk. Silakan ubah kategori produk terlebih dahulu.`
      });
    }

    await category.deleteOne();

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

// @desc    Upload category image
// @route   POST /api/categories/upload
// @access  Private/Admin
exports.uploadCategoryImage = async (req, res) => {
  try {
    if (!req.files || Object.keys(req.files).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Tidak ada file yang diunggah'
      });
    }

    const file = req.files.file;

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
    const filename = `category_${Date.now()}${path.parse(file.name).ext}`;

    // Create uploads directory if it doesn't exist
    const uploadDir = path.join(__dirname, '../public/uploads/categories');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    // Move file to upload directory
    const uploadPath = path.join(uploadDir, filename);
    await file.mv(uploadPath);

    res.status(200).json({
      success: true,
      data: `/uploads/categories/${filename}`
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Error al cargar imagen',
      error: error.message
    });
  }
};
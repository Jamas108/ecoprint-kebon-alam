// server/config/db.js
const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    // Tambahkan nama database secara eksplisit di string koneksi
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      dbName: 'ecoprint-kebon-alam' // Tambahkan nama database secara eksplisit
    });
    
    console.log(`MongoDB Terhubung: ${conn.connection.host}`);
    console.log(`Database: ${conn.connection.db.databaseName}`); // Log nama database
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
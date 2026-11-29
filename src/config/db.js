// MongoDB connection using Mongoose (local MongoDB or MongoDB Atlas, depending on MONGO_URI)
const mongoose = require('mongoose');

async function connectDB(uri) {
  await mongoose.connect(uri);
  console.log(`MongoDB connected -> ${mongoose.connection.host}/${mongoose.connection.name}`);
}

module.exports = connectDB;

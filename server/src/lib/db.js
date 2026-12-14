import mongoose from 'mongoose';

/**
 * Connect to MongoDB Atlas using the MONGO_URI environment variable.
 * Exits the process on failure so the server never starts in a broken state.
 */
export const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`✅ MongoDB connected: ${conn.connection.host}`);
  } catch (err) {
    console.error('❌ MongoDB connection error:', err.message);
    process.exit(1);
  }
};

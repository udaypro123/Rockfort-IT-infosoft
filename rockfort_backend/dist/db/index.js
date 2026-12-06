import mongoose from 'mongoose';
import { env } from '../config/env.js';
export async function connectDB() {
    await mongoose.connect(env.MONGODB_URI);
    console.log('Connected to MongoDB');
}
export async function disconnectDatabase() {
    await mongoose.disconnect();
}
export default connectDB;

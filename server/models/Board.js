import mongoose from 'mongoose';

const boardSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    members: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        role: { type: String, enum: ['admin', 'editor', 'viewer'], default: 'editor' },
      },
    ],
    columnOrder: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Column' }],
  },
  { timestamps: true }
);

export default mongoose.model('Board', boardSchema);

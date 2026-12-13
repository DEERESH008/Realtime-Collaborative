import mongoose from 'mongoose';

const columnSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    boardId: { type: mongoose.Schema.Types.ObjectId, ref: 'Board', required: true, index: true },
    taskOrder: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Task' }],
  },
  { timestamps: true }
);

export default mongoose.model('Column', columnSchema);

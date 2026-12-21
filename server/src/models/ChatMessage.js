import mongoose from 'mongoose';

const chatMessageSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true },
    role: { type: String, enum: ['fan', 'admin'], default: 'fan' },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    moderationStatus: {
      type: String,
      enum: ['approved'],
      default: 'approved'
    },
    moderatedBy: {
      type: String,
      enum: ['rules', 'ai', 'rules+ai'],
      default: 'rules'
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        return ret;
      }
    }
  }
);

chatMessageSchema.index({ matchId: 1, createdAt: -1 });

export const ChatMessage =
  mongoose.models.ChatMessage || mongoose.model('ChatMessage', chatMessageSchema);

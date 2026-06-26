import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

export interface IAnnouncementLog extends Document {
  shop: string;
  text: string;
  createdAt: Date;
}

const AnnouncementLogSchema = new Schema<IAnnouncementLog>({
  shop: { type: String, required: true, index: true },
  text: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

export const AnnouncementLog = models.AnnouncementLog || model<IAnnouncementLog>("AnnouncementLog", AnnouncementLogSchema);

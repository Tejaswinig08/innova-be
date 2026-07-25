import mongoose from "mongoose";

const visitorLogSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Visitor name is required"],
      trim: true,
    },
    purpose: {
      type: String,
      enum: ["Guest", "Delivery", "Service", "Cab/Auto", "Other"],
      default: "Guest",
    },
    flat: {
      type: String,
      required: true,
      trim: true,
    },
    inTime: {
      type: String,
      required: true,
    },
    outTime: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ["inside", "exited"],
      default: "inside",
    },
    loggedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

const VisitorLog = mongoose.model("VisitorLog", visitorLogSchema);
export default VisitorLog;

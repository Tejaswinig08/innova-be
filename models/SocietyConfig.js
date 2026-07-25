import mongoose from "mongoose";

const exceptionSchema = new mongoose.Schema(
  {
    floor: { type: Number, required: true },
    flatsCount: { type: Number, required: true },
  },
  { _id: false }
);

const societyConfigSchema = new mongoose.Schema(
  {
    societyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Society",
      required: true,
      unique: true,
    },
    wings: {
      type: [String],
      default: ["A"],
    },
    totalFloors: {
      type: Number,
      default: 10,
    },
    flatsPerFloor: {
      type: Number,
      default: 4,
    },
    exceptions: {
      type: [exceptionSchema],
      default: [],
    },
    flatsPerWing: {
      type: Number,
      default: 40,
    },
  },
  { timestamps: true }
);

const SocietyConfig = mongoose.model("SocietyConfig", societyConfigSchema);
export default SocietyConfig;

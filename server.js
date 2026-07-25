import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./config/db.js";

// Route imports
import authRoutes from "./routes/auth.js";
import complaintRoutes from "./routes/complaints.js";
import noticeRoutes from "./routes/notices.js";
import facilityRoutes from "./routes/facilities.js";
import bookingRoutes from "./routes/bookings.js";
import paymentRoutes from "./routes/payments.js";
import visitorRoutes from "./routes/visitors.js";
import expenseRoutes from "./routes/expenses.js";
import messageRoutes from "./routes/messages.js";
import eventRoutes from "./routes/events.js";
import societyConfigRoutes from "./routes/societyConfig.js";
import contactRoutes from "./routes/contact.js";
import civioraAIRoutes from "./routes/civioraAI.js";

// Load environment variables
dotenv.config();

// Connect to MongoDB
connectDB().then(async () => {
  try {
    const Facility = (await import("./models/Facility.js")).default;
    const count = await Facility.countDocuments();
    if (count === 0) {
      console.log("Seeding facilities...");
      await Facility.create([
        { name: "Party Hall", capacity: 50, hourlyRate: 2000, available: true },
        { name: "Games Club", capacity: 20, hourlyRate: 100, available: true },
        { name: "Gym & Fitness Center", capacity: 20, hourlyRate: 100, available: true },
        { name: "Sports Court", capacity: 20, hourlyRate: 500, available: true },
        { name: "Swimming Pool", capacity: 20, hourlyRate: 150, available: true },
      ]);
      console.log("Facilities seeded successfully!");
    }

    // Migrate existing users: backfill societyId
    const Society = (await import("./models/Society.js")).default;
    const User = (await import("./models/User.js")).default;
    const usersWithoutSocietyId = await User.find({
      society: { $exists: true, $ne: "" },
      societyId: { $exists: false },
    });
    for (const u of usersWithoutSocietyId) {
      let soc = await Society.findOne({ name: u.society });
      if (!soc) soc = await Society.create({ name: u.society, locality: "" });
      u.societyId = soc._id;
      await u.save();
    }
    if (usersWithoutSocietyId.length > 0) {
      console.log(`Migrated ${usersWithoutSocietyId.length} users with societyId`);
    }
  } catch (err) {
    console.error("Seeding error:", err);
  }
});

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/notices", noticeRoutes);
app.use("/api/facilities", facilityRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/visitors", visitorRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/society-config", societyConfigRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/civiora-ai", civioraAIRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Civiora API server running on port ${PORT}`);
});

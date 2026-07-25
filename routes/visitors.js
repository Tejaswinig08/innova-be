import express from "express";
import VisitorLog from "../models/VisitorLog.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router();

// GET /api/visitors — get all visitor logs
router.get("/", protect, async (req, res) => {
  try {
    const logs = await VisitorLog.find().sort({ createdAt: -1 });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/visitors — check in a visitor
router.post("/", protect, async (req, res) => {
  try {
    const { name, purpose, flat, inTime } = req.body;

    const log = await VisitorLog.create({
      name,
      purpose,
      flat,
      inTime: inTime || new Date().toLocaleString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }),
      status: "inside",
      loggedBy: req.user._id,
    });

    res.status(201).json(log);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PUT /api/visitors/:id/checkout — check out a visitor
router.put("/:id/checkout", protect, async (req, res) => {
  try {
    const log = await VisitorLog.findById(req.params.id);
    if (!log) {
      return res.status(404).json({ message: "Visitor log not found" });
    }

    log.status = "exited";
    log.outTime = new Date().toLocaleString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });

    await log.save();
    res.json(log);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;

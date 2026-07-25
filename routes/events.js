import express from "express";
import Event from "../models/Event.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router();

// GET /api/events - get events for user's society
router.get("/", protect, async (req, res) => {
  try {
    const filter = req.user.societyId ? { societyId: req.user.societyId } : {};
    const events = await Event.find(filter).sort({ date: 1 });
    res.json(events);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/events - admin creates event
router.post("/", protect, authorize("admin"), async (req, res) => {
  try {
    const { title, date, time } = req.body;
    const event = await Event.create({
      title,
      date,
      time,
      societyId: req.user.societyId,
      createdBy: req.user._id,
    });
    res.status(201).json(event);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// DELETE /api/events/:id - admin deletes event
router.delete("/:id", protect, authorize("admin"), async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: "Event not found" });
    await event.deleteOne();
    res.json({ message: "Event deleted" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;

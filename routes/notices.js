import express from "express";
import Notice from "../models/Notice.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router();

// GET /api/notices — get all notices
router.get("/", protect, async (req, res) => {
  try {
    const notices = await Notice.find().sort({ pinned: -1, createdAt: -1 });
    res.json(notices);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/notices — create a new notice (admin only)
router.post("/", protect, authorize("admin"), async (req, res) => {
  try {
    const { title, body, pinned, category, priority } = req.body;

    const notice = await Notice.create({
      title,
      body,
      pinned: pinned || false,
      category: category || "general",
      priority: priority || "low",
      postedBy: req.user._id,
    });

    res.status(201).json(notice);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PUT /api/notices/:id — update a notice (admin only)
router.put("/:id", protect, authorize("admin"), async (req, res) => {
  try {
    const notice = await Notice.findById(req.params.id);
    if (!notice) {
      return res.status(404).json({ message: "Notice not found" });
    }

    const updated = await Notice.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// DELETE /api/notices/:id — delete a notice (admin only)
router.delete("/:id", protect, authorize("admin"), async (req, res) => {
  try {
    const notice = await Notice.findById(req.params.id);
    if (!notice) {
      return res.status(404).json({ message: "Notice not found" });
    }
    await notice.deleteOne();
    res.json({ message: "Notice removed" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;

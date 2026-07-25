import express from "express";
import { protect } from "../middleware/auth.js";
import { processCivioraAI } from "../services/civioraAI.js";

const router = express.Router();

// POST /api/civiora-ai/chat
router.post("/chat", protect, async (req, res) => {
  try {
    const { messages } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ reply: "Invalid request: messages array required." });
    }
    const result = await processCivioraAI(req.user, messages);
    res.json(result);
  } catch (error) {
    console.error("Civiora AI Error:", error?.message || error);
    res.status(500).json({ reply: "Sorry, Civiora AI encountered an error. Please try again." });
  }
});

export default router;

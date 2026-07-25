import express from "express";
import Message from "../models/Message.js";
import User from "../models/User.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

function getWing(flat) {
  if (!flat) return "General";
  const match = flat.trim().match(/^([a-zA-Z]+)(?:-|\s)?\d+/);
  if (match) return match[1].toUpperCase();
  const first = flat.trim().charAt(0);
  if (/^[a-zA-Z]$/.test(first)) return first.toUpperCase();
  return "General";
}

// GET /api/messages/users — get list of users in the same society for private chat
router.get("/users", protect, async (req, res) => {
  try {
    const filter = req.user.societyId
      ? { societyId: req.user.societyId, _id: { $ne: req.user._id } }
      : { society: req.user.society, _id: { $ne: req.user._id } };
    const users = await User.find(filter).select("name email role flat title status");
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/messages/channels/society — get society chat messages
router.get("/channels/society", protect, async (req, res) => {
  try {
    const filter = req.user.societyId
      ? { societyId: req.user.societyId, channelType: "society" }
      : { society: req.user.society, channelType: "society" };
    const messages = await Message.find(filter).sort({ createdAt: 1 }).limit(100);
    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/messages/channels/wing — get wing chat messages
router.get("/channels/wing", protect, async (req, res) => {
  try {
    const wing = getWing(req.user.flat);
    const filter = req.user.societyId
      ? { societyId: req.user.societyId, channelType: "wing", wing: wing }
      : { society: req.user.society, channelType: "wing", wing: wing };
    const messages = await Message.find(filter).sort({ createdAt: 1 }).limit(100);
    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/messages/private/:userId — get direct messages with specific user
router.get("/private/:userId", protect, async (req, res) => {
  try {
    const otherUser = await User.findById(req.params.userId);
    if (!otherUser) {
      return res.status(404).json({ message: "User not found" });
    }
    // Strict block: no cross society talks (check ObjectId societyId first, fallback to name)
    const sameSociety =
      req.user.societyId && otherUser.societyId
        ? req.user.societyId.toString() === otherUser.societyId.toString()
        : otherUser.society === req.user.society;

    if (!sameSociety) {
      return res
        .status(403)
        .json({ message: "Forbidden: Cannot chat with users from other societies" });
    }

    const filter = req.user.societyId
      ? {
          societyId: req.user.societyId,
          channelType: "private",
          $or: [
            { sender: req.user._id, recipient: otherUser._id },
            { sender: otherUser._id, recipient: req.user._id },
          ],
        }
      : {
          society: req.user.society,
          channelType: "private",
          $or: [
            { sender: req.user._id, recipient: otherUser._id },
            { sender: otherUser._id, recipient: req.user._id },
          ],
        };

    const messages = await Message.find(filter).sort({ createdAt: 1 }).limit(100);

    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/messages — send a message (society, wing, or private)
router.post("/", protect, async (req, res) => {
  try {
    const { channelType, text, recipientId } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ message: "Message text cannot be empty" });
    }

    const senderWing = getWing(req.user.flat);
    let messageData = {
      sender: req.user._id,
      senderName: req.user.name,
      senderRole: req.user.role,
      society: req.user.society,
      societyId: req.user.societyId,
      channelType,
      text: text.trim(),
    };

    if (channelType === "wing") {
      messageData.wing = senderWing;
    } else if (channelType === "private") {
      if (!recipientId) {
        return res.status(400).json({ message: "Recipient ID required for private chat" });
      }
      const recipientUser = await User.findById(recipientId);
      if (!recipientUser) {
        return res.status(404).json({ message: "Recipient not found" });
      }
      const sameSociety =
        req.user.societyId && recipientUser.societyId
          ? req.user.societyId.toString() === recipientUser.societyId.toString()
          : recipientUser.society === req.user.society;

      if (!sameSociety) {
        return res
          .status(403)
          .json({ message: "Forbidden: Cannot send messages to other societies" });
      }
      messageData.recipient = recipientUser._id;
    }

    const message = await Message.create(messageData);
    res.status(201).json(message);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;

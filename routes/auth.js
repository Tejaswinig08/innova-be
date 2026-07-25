import express from "express";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Society from "../models/Society.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router();

// Generate JWT
function generateToken(id) {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "30d" });
}

// POST /api/auth/register
router.post("/register", async (req, res) => {
  try {
    const { name, email, password, role, flat, phone, society, locality, title } = req.body;

    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: "User already exists with this email" });
    }

    // Find or create Society by name + locality compound key
    let societyDoc = null;
    if (society) {
      const loc = (locality || "").trim();
      societyDoc = await Society.findOne({ name: society.trim(), locality: loc });
      if (!societyDoc) {
        societyDoc = await Society.create({ name: society.trim(), locality: loc });
      }
    }

    // Prevent duplicate flat numbers within the same society
    if (flat && societyDoc) {
      const existingFlat = await User.findOne({
        societyId: societyDoc._id,
        flat: flat.trim(),
      });
      if (existingFlat) {
        return res.status(400).json({
          message: `Flat ${flat} is already registered in this society. Please use a different flat number.`,
        });
      }
    }

    const user = await User.create({
      name,
      email,
      password,
      role: role || "resident",
      flat,
      phone,
      society: societyDoc ? societyDoc.name : society,
      societyId: societyDoc ? societyDoc._id : undefined,
      title,
    });

    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      flat: user.flat,
      phone: user.phone,
      society: user.society,
      societyId: user.societyId,
      title: user.title,
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      flat: user.flat,
      phone: user.phone,
      society: user.society,
      societyId: user.societyId,
      title: user.title,
      status: user.status,
      dues: user.dues,
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/auth/me — get current user profile
router.get("/me", protect, async (req, res) => {
  res.json(req.user);
});

// GET /api/auth/users — admin only: list all users
router.get("/users", protect, authorize("admin"), async (req, res) => {
  try {
    const users = await User.find().select("-password").sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// DELETE /api/auth/users/:id — admin only: delete a user
router.delete("/users/:id", protect, authorize("admin"), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    await user.deleteOne();
    res.json({ message: "User deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;

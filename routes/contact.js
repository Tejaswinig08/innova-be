import express from "express";
import nodemailer from "nodemailer";
import ContactMessage from "../models/ContactMessage.js";

const router = express.Router();

// POST /api/contact - send contact us message to developer mailbox
router.post("/", async (req, res) => {
  try {
    const { name, email, contactNumber, societyName, description } = req.body;

    if (!name || !email || !description) {
      return res.status(400).json({ message: "Name, email, and description are required." });
    }

    // Save to database
    const contactMsg = await ContactMessage.create({
      name,
      email,
      contactNumber: contactNumber || "",
      societyName: societyName || "",
      description,
    });

    // Format exact output requested by user
    const formattedBody = `name: ${name}
email: ${email}
contact number: ${contactNumber || "N/A"}
society name: ${societyName || "N/A"}
description: ${description}`;

    console.log("\n=======================================================");
    console.log("=== NEW CONTACT US MESSAGE (DEVELOPER MAILBOX) ===");
    console.log("=======================================================");
    console.log(formattedBody);
    console.log("=======================================================\n");

    // Send email if Nodemailer SMTP config is provided in .env
    const isConfigured =
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      process.env.SMTP_USER !== "your_email@gmail.com";

    if (isConfigured) {
      try {
        console.log("Attempting to send email via Nodemailer...");
        const transporter = nodemailer.createTransport({
          service: "gmail",
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
        });

        const recipientMail = process.env.DEVELOPER_EMAIL || process.env.SMTP_USER;

        await transporter.sendMail({
          from: `"Civiora Feedback" <${process.env.SMTP_USER}>`,
          to: recipientMail,
          subject: `[Civiora Contact Us] New Feedback from ${name}`,
          text: formattedBody,
        });
        console.log(`SUCCESS: Feedback email delivered to ${recipientMail}`);
      } catch (mailError) {
        console.error("ERROR sending email via Nodemailer:", mailError.message);
      }
    } else {
      console.log(
        "NOTICE: Live email not sent because SMTP_USER / SMTP_PASS in backend/.env are not configured or backend was not restarted."
      );
    }

    res.status(201).json({
      success: true,
      message: "Your message has been sent successfully!",
      data: contactMsg,
    });
  } catch (error) {
    console.error("Contact API Error:", error);
    res.status(500).json({ message: error.message || "Failed to send contact message" });
  }
});

// GET /api/contact - get all contact messages (for admin/developer inspection)
router.get("/", async (req, res) => {
  try {
    const messages = await ContactMessage.find().sort({ createdAt: -1 });
    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;

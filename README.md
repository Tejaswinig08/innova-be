# Civiora Backend

Welcome to the backend of the Civiora application! This is a RESTful API built with Node.js, Express, and MongoDB.

## 🚀 Tech Stack

![NodeJS](https://img.shields.io/badge/node.js-6DA55F?style=for-the-badge&logo=node.js&logoColor=white)
![Express.js](https://img.shields.io/badge/express.js-%23404d59.svg?style=for-the-badge&logo=express&logoColor=%2361DAFB)
![MongoDB](https://img.shields.io/badge/MongoDB-%234ea94b.svg?style=for-the-badge&logo=mongodb&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-black?style=for-the-badge&logo=JSON%20web%20tokens)

## 🛠️ Installation & Setup

1. **Navigate to the backend directory:**
   ```bash
   cd backend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Environment Variables:**
   Create a `.env` file in the root of the backend directory and configure your environment variables:
   ```env
   PORT=5000
   MONGO_URI=your_mongodb_connection_string
   JWT_SECRET=your_jwt_secret_key
   # Add other relevant variables like Groq API keys or Email credentials
   ```

4. **Start the server:**
   - For development (with hot-reload):
     ```bash
     npm run dev
     ```
   - For production:
     ```bash
     npm run start
     ```

## 📜 Available Scripts

- `npm run dev`: Starts the application in watch mode using `node --watch`.
- `npm run start`: Starts the application normally.

## 📦 Key Dependencies
- `express`: Web framework
- `mongoose`: MongoDB object modeling
- `jsonwebtoken`: Authentication and authorization
- `bcryptjs`: Password hashing
- `groq-sdk`: Integration with Groq
- `nodemailer`: Email sending capabilities

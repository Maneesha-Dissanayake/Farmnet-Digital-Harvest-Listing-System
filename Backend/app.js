require("dotenv").config();
const http = require("http");
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const chatRoutes = require("./Routes/chatRoutes")
const ReportRoutes = require('./Routes/ReportRoute');

const connectDB = require("./config/configure");
const AdvertiestmentRoute = require("./Routes/AdvertiestmentRoute");
const authRoutes = require("./Routes/authRoutes");
const adminRoutes = require("./Routes/adminRoutes");
const reviewRoutes = require('./Routes/reviewRoutes');
const sellerRoutes = require("./Routes/sellerRoutes");
const subscriberRoutes = require('./Routes/subscriberRoutes');
const verificationRoutes = require('./Routes/verificationRoutes');

const Conversation = require("./Model/Conversation");

const app = express();
const server = http.createServer(app);

// Socket.IO Setup
const io = new Server(server, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"],
  },
});

app.set("io", io);

// Only logged-in users can connect.
// userId comes from the verified token, NOT from the client.
io.use((socket, next) => {
  try {
    const payload = jwt.verify(socket.handshake.auth?.token, process.env.JWT_SECRET);
    const id = payload.id || payload._id || payload.userId;
    if (!id) return next(new Error("Unauthorized"));
    socket.userId = String(id);
    next();
  } catch {
    next(new Error("Unauthorized"));
  }
});

// Socket Events
const onlineUsers = new Map();

io.on("connection", (socket) => {
  console.log("Socket connected:", socket.id);

  const userId = socket.userId;

  socket.join(userId);

  if (!onlineUsers.has(userId)) {
    onlineUsers.set(userId, new Set());
  }

  onlineUsers.get(userId).add(socket.id);

  const users = Array.from(onlineUsers.keys());

  console.log("JOIN:", userId);
  console.log("ONLINE USERS:", users);

  io.emit("onlineUsers", users);
  

 
  socket.on("typing", async (data) => {
  try {
    const receiverId = String(data.receiverId);
    const senderId = socket.userId;

    if (!receiverId || senderId === receiverId) return;

    const conversation = await Conversation.findOne({
      participants: {
        $all: [senderId, receiverId],
        $size: 2,
      },
    });

    if (!conversation) return;

    socket.to(receiverId).emit("typing", {
      senderId,
    });

  } catch (error) {
    console.error("Typing error:", error);
  }
});


socket.on("stopTyping", async (data) => {
  try {
    const receiverId = String(data.receiverId);
    const senderId = socket.userId;

    if (!receiverId || senderId === receiverId) return;

    const conversation = await Conversation.findOne({
      participants: {
        $all: [senderId, receiverId],
        $size: 2,
      },
    });

    if (!conversation) return;

    socket.to(receiverId).emit("stopTyping", {
      senderId,
    });

  } catch (error) {
    console.error("Stop typing error:", error);
  }
});

  socket.on("disconnect", () => {
    const userId = socket.userId;

    if (userId && onlineUsers.has(userId)) {
      onlineUsers.get(userId).delete(socket.id);

      if (onlineUsers.get(userId).size === 0) {
        onlineUsers.delete(userId);
      }
    }

    const users = Array.from(onlineUsers.keys());

    console.log("DISCONNECT:", userId);
    console.log("ONLINE USERS:", users);

    io.emit("onlineUsers", users);
  });
});

// Middleware
app.use(express.json({ limit: "50mb" }));
app.use("/uploads", express.static("uploads"));

app.use(
  cors({
    origin: "http://localhost:3000",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    credentials: true,
  })
);
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Routes
app.use("/api/chat", chatRoutes);
app.use("/api/advertisement", AdvertiestmentRoute);
app.use('/api/advertisements', AdvertiestmentRoute);
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/sellers", sellerRoutes);
app.use('/api/subscribers', subscriberRoutes);
app.use('/api/reports', ReportRoutes);
app.use('/api/verification-requests', verificationRoutes);

app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok", message: "FarmNet API is live" });
});


// Test route
app.get("/", (req, res) => {
  res.send("Database is connected and server is running");
});



// Connect to MongoDB 
const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}).catch((err) => {
  console.log("Server failed to start:", err);
});

module.exports = app;
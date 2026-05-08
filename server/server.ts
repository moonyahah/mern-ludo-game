import { config } from "dotenv";
config({ path: "./config.env" }); // at the very top of server/server.ts

import { Server } from "socket.io";
import http from "http";
import { app } from "./app";
import { connectDb } from "./db";
import { registerSocketHandlers } from "./socket";

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
    credentials: true,
  },
});

registerSocketHandlers(io);

async function start() {
  const port = Number(process.env.PORT ?? 8000);
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) throw new Error("Missing MONGO_URI in server/config.env");

  await connectDb(mongoUri);
  console.log("MongoDB connected");

  server.listen(port, () => {
    console.log(`Server is running on port ${port}`);
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});

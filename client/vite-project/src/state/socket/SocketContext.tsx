import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { useAuth } from "../auth/AuthContext.tsx";
import { API_BASE } from "../../api.ts";

export type ServerToClientEvents = {
  "lobby:state": (state: { players: Array<{ username: string; color: string }> }) => void;
  "game:start": (payload: { gameId: string }) => void;
  "game:state": (state: any) => void;
  "chat:message": (msg: { from: string; text: string; ts: number; system?: boolean }) => void;
  "error:message": (payload: { error: string }) => void;
};

export type ClientToServerEvents = {
  "room:join": (payload: unknown, ack?: (res: { ok: boolean; error?: string }) => void) => void;
  "room:leave": (
    payload: { scope: "lobby" } | { scope: "game"; gameId: string },
    ack?: (res: { ok: boolean; error?: string }) => void,
  ) => void;
  "game:join": (payload: { gameId: string }, ack?: (res: { ok: boolean; error?: string }) => void) => void;
  "game:start": (payload: unknown, ack?: (res: { ok: boolean; error?: string; gameId?: string }) => void) => void;
  "chat:send": (payload: { text: string; gameId?: string }, ack?: (res: { ok: boolean; error?: string }) => void) => void;
  "game:roll": (payload: { gameId?: string } | unknown, ack?: (res: { ok: boolean; error?: string }) => void) => void;
  "game:move": (payload: { tokenId: string; gameId?: string }, ack?: (res: { ok: boolean; error?: string }) => void) => void;
};

type SocketContextValue = {
  socket: Socket<ServerToClientEvents, ClientToServerEvents> | null;
  connected: boolean;
};

const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket<ServerToClientEvents, ClientToServerEvents> | null>(null);

  useEffect(() => {
    if (loading) return;

    if (!user) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setConnected(false);
      return;
    }

    if (!socketRef.current) {
      socketRef.current = io(API_BASE, {
        withCredentials: true,
        transports: ["websocket"],
      });
    }

    const socket = socketRef.current;
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
    };
  }, [user, loading]);

  const value = useMemo<SocketContextValue>(() => {
    return { socket: socketRef.current, connected };
  }, [connected]);

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error("useSocket must be used within <SocketProvider>");
  return ctx;
}

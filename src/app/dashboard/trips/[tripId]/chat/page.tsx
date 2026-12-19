"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import PusherClient from "pusher-js";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  MapPin,
  MessageSquare,
  Pin,
  PinOff,
  Reply,
  Search,
  Send,
  Smile,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { UserAvatar } from "@/components/common/user-avatar";
import { EmptyState } from "@/components/common/empty-state";
import { Skeleton } from "@/components/ui/skeleton";

const QUICK_EMOJIS = ["👍", "❤️", "😂", "🔥", "✈️"];

interface PinnedMessageItem {
  id: string;
  senderId: string;
  senderName: string;
  senderImage: string | null;
  content: string;
  pinnedAt: string | null;
  createdAt: string;
}

interface ChatMessageItem {
  id: string;
  senderId: string;
  senderName: string;
  senderImage: string | null;
  content: string;
  messageType: string;
  replyToId: string | null;
  isPinned: boolean;
  editedAt: string | null;
  createdAt: string;
  reactions: Array<{ id: string; userId: string; emoji: string }>;
}

export default function TripChatPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = use(params);
  const { data: session } = useSession();
  const queryClient = useQueryClient();

  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessageItem | null>(null);
  const [pinOnSend, setPinOnSend] = useState(false);
  const [showAllPinned, setShowAllPinned] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const pusherConfigured = Boolean(
    process.env.NEXT_PUBLIC_PUSHER_KEY && process.env.NEXT_PUBLIC_PUSHER_CLUSTER
  );

  const { data, isLoading } = useQuery<{
    messages: ChatMessageItem[];
    pinnedMessages: PinnedMessageItem[];
    isOwner: boolean;
  }>({
    queryKey: ["trip-chat", tripId],
    queryFn: async () => {
      const res = await fetch(`/api/trips/${tripId}/chat`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    refetchInterval: pusherConfigured ? false : 4000,
  });

  useEffect(() => {
    if (!pusherConfigured) return;
    const pusher = new PusherClient(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
      authEndpoint: "/api/pusher/auth",
    });
    const channel = pusher.subscribe(`private-trip-${tripId}`);
    const refresh = () =>
      queryClient.invalidateQueries({ queryKey: ["trip-chat", tripId] });
    channel.bind("chat:message", refresh);
    channel.bind("chat:update", refresh);
    channel.bind("chat:delete", refresh);
    channel.bind("chat:reaction", refresh);
    channel.bind("chat:pin", refresh);

    return () => {
      channel.unbind_all();
      pusher.unsubscribe(`private-trip-${tripId}`);
      pusher.disconnect();
    };
  }, [tripId, pusherConfigured, queryClient]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [data?.messages?.length]);

  const sendMessage = useMutation({
    mutationFn: async (payload: {
      content: string;
      messageType?: "text" | "location";
      pin?: boolean;
    }) => {
      const res = await fetch(`/api/trips/${tripId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: payload.content,
          messageType: payload.messageType ?? "text",
          replyToId: replyTo?.id ?? null,
          pin: payload.pin ?? false,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to send message");
      return json;
    },
    onSuccess: () => {
      setText("");
      setReplyTo(null);
      setPinOnSend(false);
      queryClient.invalidateQueries({ queryKey: ["trip-chat", tripId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const reactMutation = useMutation({
    mutationFn: async (input: { messageId: string; emoji: string }) => {
      await fetch(`/api/trips/${tripId}/chat`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "react", ...input }),
      });
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["trip-chat", tripId] }),
  });

  const togglePinMutation = useMutation({
    mutationFn: async (messageId: string) => {
      const res = await fetch(`/api/trips/${tripId}/chat`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_pin", messageId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update pin");
      return json;
    },
    onSuccess: (json) => {
      queryClient.invalidateQueries({ queryKey: ["trip-chat", tripId] });
      toast.success(
        json.message?.isPinned
          ? "Message pinned as important update"
          : "Message unpinned"
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (messageId: string) => {
      await fetch(`/api/trips/${tripId}/chat`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", messageId }),
      });
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["trip-chat", tripId] }),
  });

  const messages = useMemo(() => {
    const list = data?.messages ?? [];
    if (!search.trim()) return list;
    return list.filter((m) =>
      m.content.toLowerCase().includes(search.toLowerCase())
    );
  }, [data?.messages, search]);

  if (isLoading) return <Skeleton className="h-[520px] w-full" />;

  const isOwner = Boolean(data?.isOwner);
  const pinnedMessages = data?.pinnedMessages ?? [];
  const displayedPinned = showAllPinned
    ? pinnedMessages
    : pinnedMessages.slice(0, 1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Group Chat</h1>
          <p className="text-sm text-muted-foreground">
            Coordinate plans, share updates, and react in real time.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search messages..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 rounded-full"
          />
        </div>
      </div>

      <Card className="flex flex-col h-[68vh] min-h-[440px] overflow-hidden">
        {/* Pinned Important Updates Banner */}
        {pinnedMessages.length > 0 && (
          <div className="border-b border-primary/15 bg-primary/[0.04] px-4 py-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Pin className="h-3.5 w-3.5" />
                Pinned Important{" "}
                {pinnedMessages.length === 1
                  ? "Update"
                  : `Updates (${pinnedMessages.length})`}
              </span>
              {pinnedMessages.length > 1 && (
                <button
                  type="button"
                  onClick={() => setShowAllPinned((s) => !s)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline cursor-pointer"
                >
                  {showAllPinned ? (
                    <>
                      Show less <ChevronUp className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      Show all ({pinnedMessages.length}){" "}
                      <ChevronDown className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {displayedPinned.map((pm) => (
                <div
                  key={pm.id}
                  className="flex items-start justify-between gap-3 rounded-xl bg-surface border border-primary/15 px-3 py-2 text-xs shadow-2xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">
                      {pm.senderName}{" "}
                      <span className="font-normal text-muted-foreground">
                        ·{" "}
                        {new Date(
                          pm.pinnedAt || pm.createdAt
                        ).toLocaleDateString()}
                      </span>
                    </p>
                    <p className="text-foreground/90 mt-0.5 break-words">
                      {pm.content}
                    </p>
                  </div>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => togglePinMutation.mutate(pm.id)}
                      disabled={togglePinMutation.isPending}
                      title="Unpin update"
                      className="text-muted-foreground hover:text-danger p-1 shrink-0 cursor-pointer"
                    >
                      <PinOff className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Message List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No messages yet"
              description="Say hello to your travel crew to kick off planning!"
            />
          ) : (
            messages.map((msg) => {
              const isMine = msg.senderId === session?.user?.id;
              const replied = msg.replyToId
                ? (data?.messages ?? []).find((m) => m.id === msg.replyToId)
                : null;

              return (
                <div
                  key={msg.id}
                  className={`flex gap-2.5 ${
                    isMine ? "flex-row-reverse" : "flex-row"
                  }`}
                >
                  <UserAvatar
                    name={msg.senderName}
                    image={msg.senderImage}
                    size="sm"
                    className="mt-1"
                  />
                  <div
                    className={`max-w-[78%] space-y-1 ${
                      isMine ? "items-end" : "items-start"
                    } flex flex-col`}
                  >
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {msg.senderName}
                      </span>
                      {msg.isPinned && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                          <Pin className="h-2.5 w-2.5" />
                          Pinned
                        </span>
                      )}
                      <span>
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    {replied && (
                      <div className="rounded-lg bg-surface-muted px-2.5 py-1 text-xs text-muted-foreground border-l-2 border-primary">
                        Replying to {replied.senderName}:{" "}
                        {replied.content.slice(0, 60)}
                      </div>
                    )}

                    <div
                      className={`group relative rounded-2xl px-4 py-2.5 text-sm shadow-2xs ${
                        isMine
                          ? "bg-primary text-white rounded-tr-xs shadow-[0_4px_14px_rgba(79,70,229,0.22)]"
                          : "bg-surface-muted/85 text-foreground rounded-tl-xs"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">
                        {msg.content}
                      </p>
                    </div>

                    {/* Reactions & Actions */}
                    <div className="flex flex-wrap items-center gap-1">
                      {Array.from(
                        new Set(msg.reactions.map((r) => r.emoji))
                      ).map((emoji) => {
                        const count = msg.reactions.filter(
                          (r) => r.emoji === emoji
                        ).length;
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() =>
                              reactMutation.mutate({
                                messageId: msg.id,
                                emoji,
                              })
                            }
                            className="rounded-full border border-border bg-surface px-2 py-0.5 text-xs hover:bg-surface-muted cursor-pointer"
                          >
                            {emoji} {count}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setReplyTo(msg)}
                        className="p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                        title="Reply"
                      >
                        <Reply className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          reactMutation.mutate({
                            messageId: msg.id,
                            emoji: QUICK_EMOJIS[0],
                          })
                        }
                        className="p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                        title="React"
                      >
                        <Smile className="h-3.5 w-3.5" />
                      </button>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => togglePinMutation.mutate(msg.id)}
                          disabled={togglePinMutation.isPending}
                          className={`p-1 cursor-pointer ${
                            msg.isPinned
                              ? "text-primary"
                              : "text-muted-foreground hover:text-primary"
                          }`}
                          title={
                            msg.isPinned
                              ? "Unpin message"
                              : "Pin as important update"
                          }
                        >
                          {msg.isPinned ? (
                            <PinOff className="h-3.5 w-3.5" />
                          ) : (
                            <Pin className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                      {isMine && (
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(msg.id)}
                          className="p-1 text-muted-foreground hover:text-danger cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <div className="border-t border-border p-3 space-y-2 bg-surface">
          {replyTo && (
            <div className="flex items-center justify-between rounded-lg bg-surface-muted px-3 py-1.5 text-xs">
              <span className="truncate">
                Replying to <strong>{replyTo.senderName}</strong>:{" "}
                {replyTo.content}
              </span>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!text.trim()) return;
              sendMessage.mutate({ content: text.trim(), pin: pinOnSend });
            }}
            className="flex items-center gap-2"
          >
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Share current location"
              onClick={() => {
                if (!navigator.geolocation) {
                  toast.error("Geolocation not supported");
                  return;
                }
                navigator.geolocation.getCurrentPosition(
                  (pos) => {
                    sendMessage.mutate({
                      content: `📍 Shared Location: https://maps.google.com/?q=${pos.coords.latitude},${pos.coords.longitude}`,
                      messageType: "location",
                    });
                  },
                  () => toast.error("Could not access location")
                );
              }}
            >
              <MapPin className="h-4 w-4 text-primary" />
            </Button>

            {isOwner && (
              <button
                type="button"
                onClick={() => setPinOnSend((p) => !p)}
                title="Publish as pinned important update"
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  pinOnSend
                    ? "bg-primary text-white shadow-xs"
                    : "bg-surface-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                <Pin className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Pin Update</span>
              </button>
            )}

            <Input
              placeholder={
                pinOnSend
                  ? "Write an important pinned update..."
                  : "Write a message..."
              }
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="flex-1 rounded-full px-4"
            />
            <Button
              type="submit"
              disabled={sendMessage.isPending || !text.trim()}
            >
              {sendMessage.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
}

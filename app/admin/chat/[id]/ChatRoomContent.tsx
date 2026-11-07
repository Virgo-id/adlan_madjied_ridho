// src/app/admin/chat/[id]/ChatRoomContent.tsx
"use client";

import { memo, useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import ChatAttachment from "@/app/components/chat/ChatAttachment";
import TombolNotifikasi from "@/app/components/chat/TombolNotifikasi";
import { segarkanBadgeAdmin } from "@/lib/push";
import {
  removeChatAttachments,
  removeChatAttachment,
  uploadChatAttachment,
} from "@/lib/chat-attachments";

interface Message {
  id: string;
  sender_id: string;
  text: string;
  is_admin: boolean;
  created_at: string;
  updated_at: string;
  reply_to_id?: string | null;
  is_read: boolean;
  attachment_path?: string | null;
  attachment_name?: string | null;
  attachment_type?: string | null;
  attachment_size?: number | null;
  status?: "sending" | "sent";
}

const ICONS = {
  back: "M15.75 19.5L8.25 12l7.5-7.5",
  close: "M6 18L18 6M6 6l12 12",
  reply: "M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3",
  edit: "M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125",
  trash:
    "M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0",
  copy:
    "M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75",
  select: "M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
} as const;

/* ---------------------------------------------------------------
   UTILITAS RINGAN
---------------------------------------------------------------- */

// Formatter dibuat sekali (membuat Intl di setiap render sangat berat di HP lawas)
const FORMAT_JAM = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" });
const FORMAT_TANGGAL = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short" });

// Pesan dimuat per halaman: yang terbaru dulu, yang lebih lama saat di-scroll ke atas
const UKURAN_HALAMAN_PESAN = 30;
const KOLOM_PESAN =
  "id, sender_id, text, is_admin, created_at, updated_at, reply_to_id, is_read, attachment_path, attachment_name, attachment_type, attachment_size";

// Batas simpanan per obrolan (aturan lama dipertahankan): jika lebih dari BATAS_PESAN,
// HAPUS_SEKALI pesan tertua dihapus dari database.
const BATAS_PESAN = 100;
const HAPUS_SEKALI = 20;

function formatWaktuPesan(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  if (d.toDateString() === new Date().toDateString()) return FORMAT_JAM.format(d);
  return `${FORMAT_TANGGAL.format(d)} ${FORMAT_JAM.format(d)}`;
}

function isValidMessage(item: any): item is Message {
  return (
    typeof item?.id === "string" &&
    typeof item?.sender_id === "string" &&
    typeof item?.text === "string" &&
    typeof item?.is_admin === "boolean" &&
    typeof item?.created_at === "string" &&
    typeof item?.updated_at === "string" &&
    typeof item?.is_read === "boolean"
  );
}

function Icon({
  d,
  className = "w-4 h-4",
  strokeWidth = 1.8,
}: {
  d: string;
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={d} />
    </svg>
  );
}

function MessageTimestamp({
  msg,
  className = "",
}: {
  msg: Message;
  className?: string;
}) {
  return (
    <span
      className={`pointer-events-none inline-flex shrink-0 select-none items-center gap-1 whitespace-nowrap font-mono text-[11px] leading-none ${className}`}
    >
      <span>{msg.updated_at ? formatWaktuPesan(msg.updated_at) : ""}</span>
      {msg.is_admin && (
        <span className="ml-0.5 inline-flex">
          {msg.status === "sending" ? (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-3 w-3 text-blue-300/70"
            >
              <path
                fillRule="evenodd"
                d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
                clipRule="evenodd"
              />
            </svg>
          ) : (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className={`h-3.5 w-3.5 ${msg.is_read ? "text-cyan-200" : "text-blue-200/70"}`}
            >
              <path
                fillRule="evenodd"
                d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
                clipRule="evenodd"
              />
              <path
                fillRule="evenodd"
                d="M13.204 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-2.5-2.5a.75.75 0 1 1 1.06-1.06l1.894 1.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
                clipRule="evenodd"
              />
            </svg>
          )}
        </span>
      )}
    </span>
  );
}

/* ---------------------------------------------------------------
   BARIS EDIT (teks edit disimpan lokal di sini, bukan di komponen induk,
   jadi mengetik tidak merender ulang seluruh daftar pesan)
---------------------------------------------------------------- */

const EditRow = memo(function EditRow({
  id,
  initialText,
  onSave,
  onCancel,
}: {
  id: string;
  initialText: string;
  onSave: (id: string, text: string) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState(initialText);

  return (
    <div className="flex w-full gap-2 rounded-2xl border border-blue-400/30 bg-blue-950/80 p-2">
      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onSave(id, text);
          if (e.key === "Escape") onCancel();
        }}
        className="flex-1 rounded-xl border border-blue-400/20 bg-blue-950/60 px-3 py-1.5 text-xs text-white outline-none transition focus:border-cyan-300/70"
        autoFocus
      />
      <button
        type="button"
        onClick={() => onSave(id, text)}
        className="cursor-pointer rounded-xl bg-linear-to-r from-blue-600 to-cyan-500 px-3 py-1.5 text-xs font-bold text-white transition duration-200 hover:from-blue-500 hover:to-cyan-400 active:scale-95"
      >
        OK
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="cursor-pointer rounded-xl bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-blue-200 transition duration-200 hover:bg-blue-500/20 active:scale-95"
      >
        Batal
      </button>
    </div>
  );
});

/* ---------------------------------------------------------------
   GELEMBUNG PESAN (memo: hanya dirender ulang kalau pesannya sendiri berubah)
---------------------------------------------------------------- */

const MessageBubble = memo(function MessageBubble({
  msg,
  repliedMsg,
  profileName,
  isEditing,
  selectionMode,
  selected,
  onSelectMessage,
  onOpenActions,
  onSaveEdit,
  onCancelEdit,
  onDeleteAttachment,
}: {
  msg: Message;
  repliedMsg: Message | null;
  profileName: string;
  isEditing: boolean;
  selectionMode: boolean;
  selected: boolean;
  onSelectMessage: (id: string, selectOnly?: boolean) => void;
  onOpenActions: (id: string) => void;
  onSaveEdit: (id: string, text: string) => void;
  onCancelEdit: () => void;
  onDeleteAttachment: (message: Message) => Promise<boolean>;
}) {
  const pressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);

  useEffect(
    () => () => {
      if (pressTimerRef.current) clearTimeout(pressTimerRef.current);
    },
    []
  );

  const clearPress = () => {
    if (pressTimerRef.current) clearTimeout(pressTimerRef.current);
    pressTimerRef.current = null;
  };

  // Mode pilih aktif: menambah pilihan. Selain itu: buka modal aksi.
  const bukaAksi = () => {
    if (msg.status === "sending") return;
    if (selectionMode) onSelectMessage(msg.id, true);
    else onOpenActions(msg.id);
  };

  const isImageAttachment =
    !!msg.attachment_path && (msg.attachment_type?.startsWith("image/") ?? false);

  return (
    <div className={`flex ${msg.is_admin ? "justify-end" : "justify-start"} items-end gap-2`}>
      <div
        className={`flex w-full max-w-[85%] flex-col sm:max-w-[70%] ${
          msg.is_admin ? "items-end" : "items-start"
        } ${selected ? "rounded-xl bg-cyan-300/10 p-1 ring-2 ring-cyan-300/80" : ""}`}
        onPointerDown={() => {
          if (msg.status === "sending" || isEditing) return;
          clearPress();
          longPressTriggeredRef.current = false;
          pressTimerRef.current = setTimeout(() => {
            longPressTriggeredRef.current = true;
            bukaAksi();
          }, 500);
        }}
        onPointerUp={clearPress}
        onPointerLeave={clearPress}
        onPointerCancel={() => {
          clearPress();
          longPressTriggeredRef.current = false;
        }}
        onContextMenu={(event) => {
          if (isEditing) return;
          event.preventDefault();
          clearPress();
          longPressTriggeredRef.current = true;
          bukaAksi();
        }}
        onClick={() => {
          if (isEditing) return;
          if (longPressTriggeredRef.current) {
            longPressTriggeredRef.current = false;
            return;
          }
          if (selectionMode) onSelectMessage(msg.id);
        }}
        onDoubleClick={(event) => {
          if (isEditing) return;
          event.preventDefault();
          clearPress();
          bukaAksi();
        }}
      >
        {isEditing ? (
          <EditRow id={msg.id} initialText={msg.text} onSave={onSaveEdit} onCancel={onCancelEdit} />
        ) : (
          <div className="relative flex max-w-full flex-col">
            {repliedMsg && (
              <div className="mb-[-4px] max-w-full select-none rounded-t-xl border-l-2 border-cyan-300/60 bg-blue-950/80 px-3 py-1 text-[11px] text-blue-200/80">
                <span className="block truncate text-[9px] font-bold text-cyan-300/80">
                  @{repliedMsg.is_admin ? "Anda" : profileName}
                </span>
                <p className="mt-0.5 truncate text-[10px] text-blue-200/80">{repliedMsg.text}</p>
              </div>
            )}

            {msg.attachment_path &&
              (isImageAttachment ? (
                <div className="inline-flex max-w-full overflow-hidden rounded-md">
                  <ChatAttachment
                    path={msg.attachment_path}
                    name={msg.attachment_name || "Lampiran"}
                    type={msg.attachment_type ?? null}
                    onDelete={() => onDeleteAttachment(msg)}
                    selectionMode={selectionMode}
                    withText={!!msg.text}
                  />
                </div>
              ) : !msg.text ? (
                <div
                  className={`max-w-full overflow-hidden rounded-md p-1 ${
                    msg.is_admin
                      ? "bg-linear-to-br from-blue-600 to-cyan-500"
                      : "border border-blue-400/20 bg-blue-950/80"
                  }`}
                >
                  <ChatAttachment
                    path={msg.attachment_path}
                    name={msg.attachment_name || "Lampiran"}
                    type={msg.attachment_type ?? null}
                    onDelete={() => onDeleteAttachment(msg)}
                    selectionMode={selectionMode}
                  />
                </div>
              ) : (
                <div className="self-end overflow-hidden rounded-md">
                  <ChatAttachment
                    path={msg.attachment_path}
                    name={msg.attachment_name || "Lampiran"}
                    type={msg.attachment_type ?? null}
                    onDelete={() => onDeleteAttachment(msg)}
                    selectionMode={selectionMode}
                    withText={!!msg.text}
                  />
                </div>
              ))}

            {msg.text && (
              <div
                className={`cursor-pointer select-none break-words p-3 px-4 text-xs leading-relaxed ${
                  msg.is_admin
                    ? `bg-linear-to-br from-blue-600 to-cyan-500 text-white ${
                        msg.attachment_path
                          ? "rounded-b-xl rounded-t-none"
                          : repliedMsg ? "rounded-b-xl rounded-tl-xl" : "rounded-2xl rounded-tr-none"
                      }`
                    : `border border-blue-400/20 bg-blue-950/80 text-blue-50 ${
                        msg.attachment_path
                          ? "border-t-0 rounded-b-xl rounded-t-none"
                          : repliedMsg ? "rounded-b-xl rounded-tr-xl" : "rounded-2xl rounded-tl-none"
                      }`
                }`}
              >
                {msg.text}
              </div>
            )}
            {(msg.text || msg.attachment_path) && (
              <div className="mt-1 flex w-full justify-end px-1">
                <MessageTimestamp
                  msg={msg}
                  className={msg.is_admin ? "text-white/70" : "text-blue-200/70"}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

/* ---------------------------------------------------------------
   KOTAK INPUT (teks ketikan disimpan lokal di sini, bukan di komponen induk:
   tiap ketukan hanya merender kotak ini, bukan seluruh daftar pesan)
---------------------------------------------------------------- */

const MessageInput = memo(function MessageInput({
  replyingTo,
  profileName,
  onSend,
  onTyping,
  onCancelReply,
}: {
  replyingTo: Message | null;
  profileName: string;
  onSend: (text: string, file: File | null) => Promise<boolean>;
  onTyping: () => void;
  onCancelReply: () => void;
}) {
  const [value, setValue] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = value;
    const file = selectedFile;
    if (!text.trim() && !file) return;

    setValue("");
    setSelectedFile(null);
    const ok = await onSend(text, file);
    // Gagal terkirim: kembalikan teks (tanpa menimpa kalau admin sudah mengetik lagi)
    if (!ok) {
      setValue((sekarang) => sekarang || text);
      if (file) setSelectedFile((sekarang) => sekarang || file);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="flex-shrink-0 border-t border-blue-400/15 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="mx-auto flex max-w-4xl flex-col overflow-hidden rounded-2xl border border-blue-400/20 bg-blue-950/60 transition focus-within:border-cyan-300/60">
        {replyingTo && (
          <div className="flex items-center justify-between bg-blue-500/10 px-4 py-1.5">
            <div className="truncate border-l-2 border-cyan-300 pl-2 pr-4 text-left">
              <span className="block text-[9px] font-bold uppercase tracking-wider text-blue-200/80">
                Membalas {replyingTo.is_admin ? "Anda" : profileName}
              </span>
              <span className="mt-0.5 block truncate text-[11px] italic text-blue-200/80">
                {replyingTo.text}
              </span>
            </div>
            <button
              type="button"
              onClick={onCancelReply}
              aria-label="Batalkan balasan"
              className="p-1 text-blue-300/70 hover:text-blue-100"
            >
              <Icon d={ICONS.close} className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>
        )}

        {selectedFile && (
          <div className="flex items-center justify-between gap-3 border-b border-blue-400/15 bg-blue-500/10 px-4 py-2">
            <span className="flex min-w-0 items-center gap-2 truncate text-xs text-blue-100">
              <Icon d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.82-2.83l8.48-8.48" />
              {selectedFile.name}
            </span>
            <button
              type="button"
              onClick={() => setSelectedFile(null)}
              aria-label="Hapus lampiran pilihan"
              className="shrink-0 text-xs text-blue-200 hover:text-white"
            >
              Hapus
            </button>
          </div>
        )}

        <div className="flex items-center gap-2 px-3 py-1.5">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={(event) => {
              setSelectedFile(event.target.files?.[0] ?? null);
              event.currentTarget.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Lampirkan file atau gambar"
            className="flex h-8 w-8 flex-shrink-0 cursor-pointer items-center justify-center rounded-xl text-blue-200 transition hover:bg-blue-500/20 hover:text-cyan-200"
          >
            <Icon d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.82-2.83l8.48-8.48" />
          </button>
          <input
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              onTyping();
            }}
            className="flex-1 bg-transparent px-1 py-2 text-xs text-white outline-none placeholder:text-blue-300/40"
            placeholder={replyingTo ? "Tulis balasan..." : "Ketik pesan..."}
          />
          <button
            type="submit"
            disabled={!value.trim() && !selectedFile}
            aria-label="Kirim"
            className="flex h-8 w-8 flex-shrink-0 items-center justify-center cursor-pointer rounded-xl bg-linear-to-r from-blue-600 to-cyan-500 p-2 text-white transition duration-200 hover:from-blue-500 hover:to-cyan-400 active:scale-90 disabled:cursor-not-allowed disabled:from-blue-900/60 disabled:to-blue-900/60 disabled:text-blue-300/40 disabled:active:scale-100"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5">
              <path d="M3.478 2.404a.75.75 0 0 0-.926.941l2.432 7.905H13.5a.75.75 0 0 1 0 1.5H4.984l-2.432 7.905a.75.75 0 0 0 .926.94 60.519 60.519 0 0 0 18.445-8.986.75.75 0 0 0 0-1.218A60.517 60.517 0 0 0 3.478 2.404Z" />
            </svg>
          </button>
        </div>
      </div>
    </form>
  );
});

/* ---------------------------------------------------------------
   KOMPONEN UTAMA
---------------------------------------------------------------- */

export default function ChatRoomContent({ chatUserId }: { chatUserId: string }) {
  const router = useRouter();
  const senderId = chatUserId;

  const [messages, setMessages] = useState<Message[]>([]);
  const [profileName, setProfileName] = useState("User");
  const [profileAvatar, setProfileAvatar] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>([]);
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);

  // Modal aksi pesan (klik lama), konfirmasi hapus, dan toast
  const [actionMessageId, setActionMessageId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const actionOpenedAtRef = useRef(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const confirmButtonRef = useRef<HTMLButtonElement>(null);

  // Realtime status
  const [isUserOnline, setIsUserOnline] = useState(false);
  const [isUserTyping, setIsUserTyping] = useState(false);

  // Infinite scroll ke atas
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const initialScrollDone = useRef(false);
  const prevCountRef = useRef(0);
  const isNearBottomRef = useRef(true);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef(0);
  const channelRef = useRef<any>(null);
  const topSentinelRef = useRef<HTMLDivElement>(null);
  const loadingOlderRef = useRef(false);
  // Posisi scroll sebelum pesan lama ditambahkan di atas, untuk menjaga tampilan tidak melompat
  const anchorRef = useRef<{ height: number; top: number } | null>(null);
  // Pesan yang dibalas tapi belum termuat (lebih lama dari halaman yang tampil)
  const replyCacheRef = useRef(new Map<string, Message>());
  const [, setReplyTick] = useState(0);

  // Salinan terbaru daftar pesan di luar render, supaya logika kirim/batas pesan
  // tidak perlu efek samping di dalam fungsi setState
  const messagesRef = useRef<Message[]>([]);
  const updateMessages = useCallback((fn: (prev: Message[]) => Message[]) => {
    const next = fn(messagesRef.current);
    if (next === messagesRef.current) return; // tidak berubah -> tidak render ulang
    messagesRef.current = next;
    setMessages(next);
  }, []);

  // Peta id -> pesan: mencari pesan yang dibalas jadi O(1), bukan find() untuk tiap pesan
  const messagesById = useMemo(() => {
    const map = new Map<string, Message>();
    for (const m of messages) map.set(m.id, m);
    return map;
  }, [messages]);

  useEffect(
    () => () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    },
    []
  );

  // Lacak apakah admin sedang berada di dekat bawah (untuk pesan baru yang masuk)
  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    isNearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  // Scroll:
  // 1) Pertama kali obrolan terbuka -> langsung loncat ke paling bawah (tanpa animasi)
  // 2) Pesan baru -> halus ke bawah, hanya jika pesan dari admin sendiri atau admin memang di bawah
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || isLoading) return;

    // Pesan lama baru ditambahkan di atas: pertahankan posisi baca, jangan lompat
    if (anchorRef.current) {
      const { height, top } = anchorRef.current;
      anchorRef.current = null;
      el.scrollTop = el.scrollHeight - height + top;
      prevCountRef.current = messages.length;
      return;
    }

    if (!initialScrollDone.current) {
      el.scrollTop = el.scrollHeight;
      initialScrollDone.current = true;
      prevCountRef.current = messages.length;
      return;
    }

    const added = messages.length > prevCountRef.current;
    prevCountRef.current = messages.length;
    if (!added) return;

    const last = messages[messages.length - 1];
    if (last?.is_admin || isNearBottomRef.current) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [isLoading, messages]);

  // Proteksi auth admin
  useEffect(() => {
    const checkUser = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) router.push("/loginadmin");
    };
    checkUser();
  }, [router]);

  // Escape: tutup konfirmasi hapus -> modal aksi -> pilihan pesan.
  useEffect(() => {
    if (!deleteTargetId && !actionMessageId && selectedMessageIds.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (deleteTargetId) setDeleteTargetId(null);
      else if (actionMessageId) setActionMessageId(null);
      else setSelectedMessageIds([]);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [deleteTargetId, actionMessageId, selectedMessageIds.length]);

  // Fokus tombol konfirmasi hapus
  useEffect(() => {
    if (deleteTargetId) confirmButtonRef.current?.focus();
  }, [deleteTargetId]);

  const markMessagesAsRead = useCallback(async () => {
    try {
      await supabase
        .from("messages")
        .update({ is_read: true })
        .eq("sender_id", senderId)
        .eq("is_admin", false)
        .eq("is_read", false);
      void segarkanBadgeAdmin();
    } catch (error) {
      console.error("Gagal memperbarui status terbaca:", error);
    }
  }, [senderId]);

  // Batas pesan dihitung dari database (bukan dari pesan yang termuat), karena kini hanya sebagian yang dimuat
  const enforceMessageLimit = useCallback(async () => {
    try {
      const { count, error: errCount } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("sender_id", senderId);
      if (errCount || (count ?? 0) <= BATAS_PESAN) return;

      const { data: tertua, error: errTertua } = await supabase
        .from("messages")
        .select("id, attachment_path")
        .eq("sender_id", senderId)
        .order("created_at", { ascending: true })
        .limit(HAPUS_SEKALI);
      if (errTertua || !tertua?.length) return;

      const ids = tertua.map((r) => r.id as string);
      await removeChatAttachments(
        tertua
          .map((r) => r.attachment_path)
          .filter((path): path is string => typeof path === "string")
      );
      const { error } = await supabase.from("messages").delete().in("id", ids);
      if (error) throw error;

      const hapus = new Set(ids);
      updateMessages((prev) => prev.filter((msg) => !hapus.has(msg.id)));
    } catch (err) {
      console.error("Gagal memotong kapasitas pesan terlama:", err);
    }
  }, [senderId, updateMessages]);

  // Ambil pesan yang dibalas tapi tidak ada di halaman yang termuat, supaya kutipan balasan tetap tampil
  const ambilBalasanHilang = useCallback(async (daftar: Message[]) => {
    const ada = new Set(messagesRef.current.map((m) => m.id));
    const ids = Array.from(
      new Set(
        daftar
          .map((m) => m.reply_to_id)
          .filter((id): id is string => !!id && !ada.has(id) && !replyCacheRef.current.has(id))
      )
    );
    if (ids.length === 0) return;

    const { data } = await supabase.from("messages").select(KOLOM_PESAN).in("id", ids);
    if (!data?.length) return;
    data.forEach((r) => replyCacheRef.current.set(r.id, r as Message));
    setReplyTick((t) => t + 1);
  }, []);

  const fetchRoomData = useCallback(
    async (silent = false) => {
      try {
        if (!silent) {
          setSelectedMessageIds([]);
          setActionMessageId(null);
          setIsLoading(true);
        }

        // Profil user
        const { data: prof } = await supabase
          .from("profiles")
          .select("full_name, avatar_url")
          .eq("id", senderId)
          .single();

        if (prof?.full_name) setProfileName(prof.full_name);
        if (prof?.avatar_url) setProfileAvatar(prof.avatar_url);

        // Hanya halaman terbaru (urut turun, lalu dibalik agar tampil dari lama ke baru)
        const { data: msgs } = await supabase
          .from("messages")
          .select(KOLOM_PESAN)
          .eq("sender_id", senderId)
          .order("created_at", { ascending: false })
          .limit(UKURAN_HALAMAN_PESAN);

        if (msgs) {
          const validMessages = msgs
            .filter(isValidMessage)
            .map((msg) => ({ ...msg, status: "sent" as const }))
            .reverse();
          updateMessages(() => validMessages);
          setHasOlder(msgs.length === UKURAN_HALAMAN_PESAN);
          void ambilBalasanHilang(validMessages);
          void enforceMessageLimit();
        }
      } catch (error) {
        console.error("Gagal memuat data chat:", error);
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [senderId, enforceMessageLimit, ambilBalasanHilang, updateMessages]
  );

  // Infinite scroll: muat halaman pesan yang lebih lama
  const loadOlder = useCallback(async () => {
    if (loadingOlderRef.current) return;
    const oldest = messagesRef.current[0];
    if (!oldest) return;

    loadingOlderRef.current = true;
    setLoadingOlder(true);

    try {
      const { data, error } = await supabase
        .from("messages")
        .select(KOLOM_PESAN)
        .eq("sender_id", senderId)
        .lt("created_at", oldest.created_at)
        .order("created_at", { ascending: false })
        .limit(UKURAN_HALAMAN_PESAN);

      if (error) {
        setHasOlder(false);
        return;
      }

      const rows = data ?? [];
      setHasOlder(rows.length === UKURAN_HALAMAN_PESAN);

      const ada = new Set(messagesRef.current.map((m) => m.id));
      const baru = rows
        .filter(isValidMessage)
        .filter((m) => !ada.has(m.id))
        .map((m) => ({ ...m, status: "sent" as const }))
        .reverse();

      if (baru.length > 0) {
        const el = scrollRef.current;
        if (el) anchorRef.current = { height: el.scrollHeight, top: el.scrollTop };
        updateMessages((prev) => [...baru, ...prev]);
        void ambilBalasanHilang(baru);
      }
    } finally {
      loadingOlderRef.current = false;
      setLoadingOlder(false);
    }
  }, [senderId, updateMessages, ambilBalasanHilang]);

  // Sentinel di paling atas daftar: begitu terlihat, muat pesan yang lebih lama.
  // Efek dibuat ulang setelah tiap pemuatan, jadi kalau masih terlihat akan lanjut memuat.
  useEffect(() => {
    const el = topSentinelRef.current;
    const root = scrollRef.current;
    if (isLoading || !hasOlder || loadingOlder || !el || !root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadOlder();
      },
      { root, rootMargin: "200px 0px 0px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isLoading, hasOlder, loadingOlder, loadOlder]);

  // Setup realtime
  useEffect(() => {
    fetchRoomData(false).then(() => {
      markMessagesAsRead();
    });

    const channel = supabase.channel(`room-${senderId}`, {
      config: {
        presence: { key: "admin" },
      },
    });

    channelRef.current = channel;

    channel
      // 1. Perubahan data pesan
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `sender_id=eq.${senderId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const newMsg = payload.new as Message;
            if (newMsg.is_admin) return;

            updateMessages((prev) => {
              if (prev.some((m) => m.id === newMsg.id)) return prev;
              return [...prev, { ...newMsg, status: "sent" as const }];
            });
            markMessagesAsRead();
          } else if (payload.eventType === "UPDATE") {
            const updatedMsg = payload.new as Message;
            updateMessages((prev) => {
              const idx = prev.findIndex((m) => m.id === updatedMsg.id);
              if (idx === -1) return prev;
              const lama = prev[idx];
              // Tidak ada yang berubah (mis. event balasan dari update sendiri) -> lewati
              if (
                lama.text === updatedMsg.text &&
                lama.is_read === updatedMsg.is_read &&
                lama.updated_at === updatedMsg.updated_at
              ) {
                return prev;
              }
              const next = prev.slice();
              next[idx] = { ...lama, ...updatedMsg };
              return next;
            });
          } else if (payload.eventType === "DELETE") {
            const deletedId = payload.old?.id;
            if (deletedId) {
              updateMessages((prev) =>
                prev.some((m) => m.id === deletedId) ? prev.filter((m) => m.id !== deletedId) : prev
              );
            }
          }
        }
      )
      // 2. Presence (online/offline)
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const isUserInRoom = Object.prototype.hasOwnProperty.call(state, "user");
        setIsUserOnline(isUserInRoom);
      })
      // 3. Broadcast (user sedang mengetik)
      .on("broadcast", { event: "typing" }, (payload) => {
        setIsUserTyping(!!payload.payload?.isTyping);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    return () => {
      // removeChannel (bukan sekadar unsubscribe) supaya channel lama tidak menumpuk di memori
      supabase.removeChannel(channel);
      channelRef.current = null;
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [senderId, fetchRoomData, markMessagesAsRead, updateMessages]);

  // Sinyal mengetik admin ke user: dibatasi maksimal sekali per 1,5 detik
  // (sebelumnya dikirim di setiap ketukan), lalu sinyal "berhenti" 2 detik setelah ketukan terakhir
  const handleTyping = useCallback(() => {
    const channel = channelRef.current;
    if (!channel) return;

    const now = Date.now();
    if (now - lastTypingSentRef.current > 1500) {
      lastTypingSentRef.current = now;
      channel.send({ type: "broadcast", event: "typing", payload: { isTyping: true } });
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      lastTypingSentRef.current = 0;
      channelRef.current?.send({ type: "broadcast", event: "typing", payload: { isTyping: false } });
    }, 2000);
  }, []);

  const stopTyping = useCallback(() => {
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    lastTypingSentRef.current = 0;
    channelRef.current?.send({ type: "broadcast", event: "typing", payload: { isTyping: false } });
  }, []);

  const handleRemoveAttachment = async (message: Message): Promise<boolean> => {
    if (!message.attachment_path) return false;
    if (!confirm("Hapus pesan ini beserta file atau gambarnya?")) return false;
    try {
      await removeChatAttachment(message.attachment_path);
    } catch (error) {
      console.error("Gagal menghapus file dari Supabase Storage:", error);
      alert(error instanceof Error ? error.message : "Gagal menghapus file dari Storage.");
      return false;
    }
    const { data, error } = await supabase
      .from("messages")
      .delete()
      .eq("id", message.id)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Gagal menghapus pesan setelah menghapus lampiran:", {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
      alert(`File sudah dihapus, tetapi pesan tidak terhapus: ${error.message}`);
      return false;
    }

    if (!data) {
      console.error(
        "File sudah dihapus, tetapi pesan tidak ditemukan atau DELETE ditolak oleh policy RLS."
      );
      alert("File sudah dihapus, tetapi pesan tidak terhapus. Periksa policy DELETE pada tabel messages.");
      return false;
    }

    updateMessages((prev) => prev.filter((item) => item.id !== message.id));
    setSelectedMessageIds((prev) => prev.filter((id) => id !== message.id));
    return true;
  };

  const toggleSelectedMessage = useCallback((messageId: string, selectOnly = false) => {
    setSelectedMessageIds((current) => {
      if (selectOnly) {
        return current.includes(messageId) ? current : [...current, messageId];
      }
      return current.includes(messageId)
        ? current.filter((id) => id !== messageId)
        : [...current, messageId];
    });
  }, []);

  /* ---- Modal aksi pesan ---- */

  const bukaAksiPesan = useCallback((messageId: string) => {
    actionOpenedAtRef.current = Date.now();
    setActionMessageId(messageId);
  }, []);

  const tampilkanToast = (pesan: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(pesan);
    toastTimerRef.current = setTimeout(() => setToast(null), 1800);
  };

  const salinPesan = async (message: Message) => {
    const teks = message.text;
    if (!teks) return;

    let berhasil = false;
    try {
      await navigator.clipboard.writeText(teks);
      berhasil = true;
    } catch {
      // Cadangan untuk browser tanpa Clipboard API / konteks non-HTTPS
      try {
        const area = document.createElement("textarea");
        area.value = teks;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        berhasil = document.execCommand("copy");
        document.body.removeChild(area);
      } catch {
        berhasil = false;
      }
    }

    setActionMessageId(null);
    tampilkanToast(berhasil ? "Pesan disalin" : "Gagal menyalin pesan");
  };

  const executeDeleteMessage = async () => {
    if (!deleteTargetId) return;

    const message = messagesRef.current.find((item) => item.id === deleteTargetId);
    try {
      if (message?.attachment_path) {
        await removeChatAttachment(message.attachment_path);
      }

      const { data, error } = await supabase
        .from("messages")
        .delete()
        .eq("id", deleteTargetId)
        .eq("sender_id", senderId)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data) {
        throw new Error("Pesan tidak terhapus. Periksa policy DELETE pada tabel messages.");
      }

      updateMessages((prev) => prev.filter((msg) => msg.id !== deleteTargetId));
      setSelectedMessageIds((prev) => prev.filter((id) => id !== deleteTargetId));
    } catch (error) {
      console.error("Gagal menghapus pesan chat:", error);
      alert(error instanceof Error ? error.message : "Gagal menghapus pesan.");
    }
    setDeleteTargetId(null);
  };

  const deleteSelectedMessages = async () => {
    const targets = messages.filter(
      (message) => selectedMessageIds.includes(message.id) && message.is_admin
    );
    if (targets.length === 0) return;
    if (!confirm(`Hapus ${targets.length} pesan admin yang dipilih?`)) return;

    try {
      await removeChatAttachments(
        targets
          .map((message) => message.attachment_path)
          .filter((path): path is string => typeof path === "string")
      );
      const ids = targets.map((message) => message.id);
      const { data, error } = await supabase
        .from("messages")
        .delete()
        .in("id", ids)
        .eq("sender_id", senderId)
        .select("id");
      if (error) throw error;
      const deletedIds = new Set((data ?? []).map((row) => row.id));
      if (deletedIds.size !== ids.length) {
        throw new Error("Sebagian pesan tidak dapat dihapus oleh policy database.");
      }

      updateMessages((prev) => prev.filter((message) => !deletedIds.has(message.id)));
      setSelectedMessageIds((prev) => prev.filter((id) => !deletedIds.has(id)));
    } catch (error) {
      console.error("Gagal menghapus pesan yang dipilih:", error);
      alert(error instanceof Error ? error.message : "Gagal menghapus pesan.");
    }
  };

  const editSelectedMessage = () => {
    const message = messages.find((item) => item.id === selectedMessageIds[0]);
    if (!message || !message.is_admin || !message.text) return;
    setEditingId(message.id);
    setSelectedMessageIds([]);
  };

  const handleClearAllMessages = async () => {
    const firstConfirmation = confirm(
      `Apakah Anda yakin ingin menghapus SEMUA pesan dengan ${profileName}?`
    );
    if (!firstConfirmation) return;

    const secondConfirmation = confirm(
      "Tindakan ini permanen dan riwayat obrolan tidak dapat dikembalikan. Lanjutkan?"
    );
    if (!secondConfirmation) return;

    try {
      const { data: messagesToDelete, error: fetchError } = await supabase
        .from("messages")
        .select("attachment_path")
        .eq("sender_id", senderId);
      if (fetchError) throw fetchError;
      await removeChatAttachments(
        (messagesToDelete ?? [])
          .map((message) => message.attachment_path)
          .filter((path): path is string => typeof path === "string")
      );

      const { error } = await supabase.from("messages").delete().eq("sender_id", senderId);

      if (error) throw error;

      updateMessages(() => []);
      setSelectedMessageIds([]);
      alert("Semua riwayat pesan berhasil dibersihkan.");
    } catch (error) {
      console.error("Gagal membersihkan pesan:", error);
      alert("Gagal menghapus semua pesan. Silakan coba lagi.");
    }
  };

  const handleEditMessage = useCallback(
    async (messageId: string, newText: string) => {
      if (!newText.trim()) return;
      const { error } = await supabase.from("messages").update({ text: newText }).eq("id", messageId);
      if (error) {
        alert("Gagal mengubah pesan");
      } else {
        updateMessages((prev) => prev.map((msg) => (msg.id === messageId ? { ...msg, text: newText } : msg)));
        setEditingId(null);
        setSelectedMessageIds([]);
      }
    },
    [updateMessages]
  );

  // Mengembalikan true jika berhasil terkirim (false -> kotak input mengembalikan teksnya)
  const handleSend = useCallback(
    async (text: string, file: File | null): Promise<boolean> => {
      stopTyping();

      const currentReplyId = replyingTo?.id || null;
      setReplyingTo(null);

      const tempId = `temp-${Date.now()}`;
      const sekarang = new Date().toISOString();
      const optimisticMessage: Message = {
        id: tempId,
        sender_id: senderId,
        text,
        is_admin: true,
        reply_to_id: currentReplyId,
        is_read: false,
        created_at: sekarang,
        updated_at: sekarang,
        status: "sending",
      };

      updateMessages((prev) => [...prev, optimisticMessage]);

      let uploadedAttachment: Awaited<ReturnType<typeof uploadChatAttachment>> | null = null;
      try {
        if (file) {
          uploadedAttachment = await uploadChatAttachment(file, senderId);
          updateMessages((prev) =>
            prev.map((msg) =>
              msg.id === tempId ? { ...msg, ...uploadedAttachment } : msg
            )
          );
        }

        const { data, error } = await supabase
          .from("messages")
          .insert({
            sender_id: senderId,
            text: text.trim(),
            is_admin: true,
            reply_to_id: currentReplyId,
            is_read: false,
            ...(uploadedAttachment ?? {}),
          })
          .select()
          .single();

        if (error || !data) {
          updateMessages((prev) => prev.filter((msg) => msg.id !== tempId));
          if (uploadedAttachment) {
            await removeChatAttachment(uploadedAttachment.attachment_path);
          }
          if (error) console.error("Gagal menyimpan pesan chat:", error);
          alert("Gagal mengirim pesan atau lampiran.");
          return false;
        }

        updateMessages((prev) =>
          prev.map((msg) =>
            msg.id === tempId
              ? ({
                  ...msg,
                  id: data.id,
                  status: "sent" as const,
                  created_at: data.created_at ?? msg.created_at,
                  updated_at: data.updated_at ?? msg.updated_at,
                } as Message)
              : msg
          )
        );
        // Dipanggil di luar fungsi setState (sebelumnya di dalamnya, sehingga bisa jalan dua kali)
        void enforceMessageLimit();
        return true;
      } catch (error) {
        updateMessages((prev) => prev.filter((msg) => msg.id !== tempId));
        if (uploadedAttachment) {
          try {
            await removeChatAttachment(uploadedAttachment.attachment_path);
          } catch (cleanupError) {
            console.error("Gagal membersihkan lampiran yang gagal dikirim:", cleanupError);
          }
        }
        console.error("Gagal mengirim pesan chat:", error);
        alert(error instanceof Error ? error.message : "Gagal mengirim pesan.");
        return false;
      }
    },
    [replyingTo, senderId, stopTyping, updateMessages, enforceMessageLimit]
  );

  const cancelEdit = useCallback(() => {
    setEditingId(null);
    setSelectedMessageIds([]);
  }, []);
  const cancelReply = useCallback(() => setReplyingTo(null), []);
  const selectedMessages = messages.filter((message) =>
    selectedMessageIds.includes(message.id)
  );
  const selectedMessage = selectedMessages[0];
  const canEditSelected =
    selectedMessages.length === 1 && !!selectedMessage?.text && selectedMessage.is_admin;
  const canDeleteSelected = selectedMessages.some((message) => message.is_admin);

  // Pesan yang sedang ditampilkan di modal aksi
  const actionMessage = actionMessageId ? messagesById.get(actionMessageId) ?? null : null;
  const actionIsOwn = !!actionMessage && actionMessage.is_admin;

  const itemModalClass =
    "flex w-full cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition";

  return (
    <div className="relative flex h-full flex-col overflow-hidden text-blue-100 antialiased">
      {/* HEADER */}
      <header className="flex flex-shrink-0 items-center justify-between border-b border-blue-400/15 bg-linear-to-r from-blue-700/30 to-cyan-500/10 p-4">
        <div className="flex min-w-0 items-center gap-3">
          {/* Tombol kembali: panah < saja (hanya di HP) */}
          <Link
            href="/admin/chat"
            aria-label="Kembali"
            className="-ml-1 rounded-full p-2 text-blue-200 transition duration-200 hover:bg-blue-500/15 hover:text-white active:scale-90 md:hidden"
          >
            <Icon d={ICONS.back} className="h-5 w-5" strokeWidth={2.2} />
          </Link>

          {/* Foto profil */}
          <div className="relative flex-shrink-0">
            {profileAvatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profileAvatar}
                alt={profileName}
                className="h-9 w-9 rounded-full object-cover"
                referrerPolicy="no-referrer"
                decoding="async"
                width={36}
                height={36}
              />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-linear-to-br from-blue-500 to-cyan-400 text-xs font-bold uppercase text-white">
                {profileName.charAt(0)}
              </div>
            )}

            {/* Indikator online/offline */}
            <span
              className={`absolute bottom-0 right-0 inline-block h-2.5 w-2.5 rounded-full border-2 border-[#040a16] ${
                isUserOnline ? "bg-emerald-500" : "bg-blue-900"
              }`}
            ></span>
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold tracking-wide text-white">{profileName}</h2>
            <p className="mt-0.5 min-h-[12px] text-[10px] font-medium tracking-wide">
              {isUserTyping ? (
                <span className="text-cyan-300">sedang mengetik...</span>
              ) : isUserOnline ? (
                <span className="text-emerald-500">online</span>
              ) : (
                <span className="text-blue-300/70">offline</span>
              )}
            </p>
          </div>
        </div>

        <button
          onClick={handleClearAllMessages}
          title="Hapus semua pesan"
          className="cursor-pointer rounded-full p-2 text-blue-300/80 transition duration-200 hover:bg-red-950/40 hover:text-red-300 active:scale-90"
        >
          <Icon d={ICONS.trash} className="h-4 w-4" />
          <span className="sr-only">Hapus Semua Pesan</span>
        </button>
      </header>

      {/* AREA PESAN */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="scrollbar-biru flex-1 space-y-4 overflow-y-auto p-4 md:p-6"
      >
        {isLoading ? (
          <div className="flex h-full items-center justify-center text-xs font-medium uppercase tracking-widest text-blue-300/60">
            Sinkronisasi...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs font-medium italic text-blue-300/60">
            Tidak ada pesan di obrolan ini.
          </div>
        ) : (
          <>
            {/* Pemicu infinite scroll ke atas */}
            {hasOlder && <div ref={topSentinelRef} aria-hidden="true" className="h-px" />}
            {loadingOlder && (
              <div className="text-center text-[11px] italic text-blue-300/60">Memuat pesan lama...</div>
            )}

            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                msg={msg}
                repliedMsg={
                  msg.reply_to_id
                    ? messagesById.get(msg.reply_to_id) ?? replyCacheRef.current.get(msg.reply_to_id) ?? null
                    : null
                }
                profileName={profileName}
                isEditing={editingId === msg.id}
                selectionMode={selectedMessages.length > 0}
                selected={selectedMessageIds.includes(msg.id)}
                onSelectMessage={toggleSelectedMessage}
                onOpenActions={bukaAksiPesan}
                onSaveEdit={handleEditMessage}
                onCancelEdit={cancelEdit}
                onDeleteAttachment={handleRemoveAttachment}
              />
            ))}
          </>
        )}
      </div>

      {selectedMessages.length > 0 && (
        <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-t border-cyan-300/20 bg-blue-950/95 px-2 py-2 sm:gap-2 sm:px-4">
          <span className="mr-auto shrink-0 px-2 text-xs font-semibold text-cyan-100">
            {selectedMessages.length} dipilih
          </span>
          <button
            type="button"
            onClick={() => setSelectedMessageIds([])}
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-2 text-xs text-blue-100 hover:bg-blue-500/20"
            aria-label="Batal memilih pesan"
          >
            <Icon d={ICONS.close} className="h-4 w-4" />
            Batal
          </button>
          <button
            type="button"
            onClick={() => void deleteSelectedMessages()}
            disabled={!canDeleteSelected}
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-2 text-xs text-red-300 hover:bg-red-500/15 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon d={ICONS.trash} className="h-4 w-4" />
            Hapus
          </button>
          <button
            type="button"
            onClick={editSelectedMessage}
            disabled={!canEditSelected}
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-2 text-xs text-blue-100 hover:bg-blue-500/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon d={ICONS.edit} className="h-4 w-4" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => {
              if (selectedMessages.length !== 1) return;
              setReplyingTo(selectedMessages[0]);
              setSelectedMessageIds([]);
            }}
            disabled={selectedMessages.length !== 1}
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-2 text-xs text-blue-100 hover:bg-blue-500/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon d={ICONS.reply} className="h-4 w-4" />
            Balas
          </button>
        </div>
      )}

      <TombolNotifikasi teks="Aktifkan notifikasi agar tahu saat ada pesan baru" />

      {/* FORM INPUT */}
      <MessageInput
        replyingTo={replyingTo}
        profileName={profileName}
        onSend={handleSend}
        onTyping={handleTyping}
        onCancelReply={cancelReply}
      />

      {/* ===== MODAL AKSI PESAN (klik lama) ===== */}
      {actionMessage && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
          onMouseDown={(e) => {
            // Abaikan event ikutan dari penekanan lama yang baru membuka modal
            if (Date.now() - actionOpenedAtRef.current < 300) return;
            if (e.target === e.currentTarget) setActionMessageId(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Aksi pesan"
            className="relative w-full max-w-xs overflow-hidden rounded-[2rem] border border-blue-400/30 bg-linear-to-br from-blue-950 to-zinc-950"
          >
            <div className="bg-linear-to-br from-blue-700 via-blue-600 to-cyan-400 px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-black text-white">Aksi Pesan</h3>
                  <p className="mt-1 line-clamp-2 break-words text-xs text-blue-50/85">
                    {actionMessage.text || actionMessage.attachment_name || "Lampiran"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActionMessageId(null)}
                  aria-label="Tutup"
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/20 text-white transition hover:bg-white/30 active:scale-90"
                >
                  <Icon d={ICONS.close} className="h-4 w-4" strokeWidth={2} />
                </button>
              </div>
            </div>

            <div className="p-2">
              <button
                type="button"
                onClick={() => {
                  setReplyingTo(actionMessage);
                  setActionMessageId(null);
                }}
                className={`${itemModalClass} text-blue-100 hover:bg-blue-500/15 active:bg-blue-500/25`}
              >
                <Icon d={ICONS.reply} className="h-4 w-4" />
                Balas
              </button>

              {actionMessage.text && (
                <button
                  type="button"
                  onClick={() => void salinPesan(actionMessage)}
                  className={`${itemModalClass} text-blue-100 hover:bg-blue-500/15 active:bg-blue-500/25`}
                >
                  <Icon d={ICONS.copy} className="h-4 w-4" />
                  Salin
                </button>
              )}

              {actionIsOwn && actionMessage.text && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(actionMessage.id);
                    setActionMessageId(null);
                  }}
                  className={`${itemModalClass} text-blue-100 hover:bg-blue-500/15 active:bg-blue-500/25`}
                >
                  <Icon d={ICONS.edit} className="h-4 w-4" />
                  Edit
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  toggleSelectedMessage(actionMessage.id, true);
                  setActionMessageId(null);
                }}
                className={`${itemModalClass} text-blue-100 hover:bg-blue-500/15 active:bg-blue-500/25`}
              >
                <Icon d={ICONS.select} className="h-4 w-4" />
                Pilih
              </button>

              {actionIsOwn && (
                <button
                  type="button"
                  onClick={() => {
                    setDeleteTargetId(actionMessage.id);
                    setActionMessageId(null);
                  }}
                  className={`${itemModalClass} text-red-300 hover:bg-red-500/15 active:bg-red-500/25`}
                >
                  <Icon d={ICONS.trash} className="h-4 w-4" />
                  Hapus
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===== MODAL KONFIRMASI HAPUS ===== */}
      {deleteTargetId && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDeleteTargetId(null);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label="Hapus pesan"
            className="relative w-full max-w-xs overflow-hidden rounded-[2rem] border border-blue-400/30 bg-linear-to-br from-blue-950 to-zinc-950"
          >
            <div className="bg-linear-to-br from-blue-700 via-blue-600 to-cyan-400 px-5 py-4">
              <h3 className="text-base font-black text-white">Hapus Pesan?</h3>
            </div>
            <div className="space-y-4 p-5">
              <p className="text-xs leading-relaxed text-blue-200/80">
                Tindakan ini tidak dapat dibatalkan. Pesan akan dihapus secara permanen.
              </p>
              <div className="flex gap-2">
                <button
                  ref={confirmButtonRef}
                  type="button"
                  onClick={() => void executeDeleteMessage()}
                  className="flex-1 cursor-pointer rounded-2xl bg-linear-to-r from-blue-600 to-cyan-500 py-2.5 text-xs font-bold text-white outline-none transition duration-200 hover:scale-[1.02] hover:from-blue-500 hover:to-cyan-400 focus-visible:ring-2 focus-visible:ring-cyan-300 active:scale-95"
                >
                  Hapus (Enter)
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTargetId(null)}
                  className="flex-1 cursor-pointer rounded-2xl border border-blue-400/30 bg-blue-500/10 py-2.5 text-xs font-semibold text-blue-100 transition duration-200 hover:bg-blue-500/20 active:scale-95"
                >
                  Batal (Esc)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== TOAST ===== */}
      {toast && (
        <div
          role="status"
          className="pointer-events-none absolute inset-x-0 bottom-24 z-50 flex justify-center px-4"
        >
          <span className="rounded-full border border-cyan-300/30 bg-blue-950/95 px-4 py-2 text-xs font-semibold text-cyan-100">
            {toast}
          </span>
        </div>
      )}
    </div>
  );
}
import { useNavigate, useParams } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { supabase } from "../utils/supabaseFix";
import Pomodoro from "../components/pomodoro";
import VideoSync from "../components/video";
import bg1 from "../assets/bg1.png";
import bg2 from "../assets/bg2.png";
import bg3 from "../assets/bg3.png";
import bg4 from "../assets/bg4.png";
import fallbackBg from "../assets/background2.png";

const BG_MAP = { bg1, bg2, bg3, bg4 };

function resolveBg(value) {
  if (!value) return fallbackBg;
  if (BG_MAP[value]) return BG_MAP[value];
  return value; // URL from storage upload
}

export default function MainRoom() {
  const navigate = useNavigate();
  const { id } = useParams();
  const chatEndRef = useRef(null);
  const broadcastRef = useRef(null);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [user, setUser] = useState(null);
  const [requests, setRequests] = useState([]);
  const [room, setRoom] = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [accessStatus, setAccessStatus] = useState("checking"); // "checking" | "approved" | "waiting"
  const [onlineCount, setOnlineCount] = useState(0);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (storedUser) setUser(JSON.parse(storedUser));
  }, []);

  // Hämta rumsdetaljer och kontrollera åtkomst
  useEffect(() => {
    const fetchRoom = async () => {
      const currentUser = JSON.parse(localStorage.getItem("user") || "null");
      if (!currentUser) { navigate("/"); return; }

      const { data } = await supabase
        .from("rooms")
        .select("*")
        .eq("id", id)
        .single();

      if (!data) { navigate("/browse"); return; }
      setRoom(data);

      // Publikt rum eller ägaren → direkt in
      if (!data.is_private || data.owner_id === currentUser.sub) {
        setAccessStatus("approved");
        return;
      }

      // Privat rum 
      const { data: req } = await supabase
        .from("room_requests")
        .select("id")
        .eq("room_id", id)
        .eq("requester_email", currentUser.email)
        .eq("status", "accepted")
        .maybeSingle();

      setAccessStatus(req ? "approved" : "waiting");
    };

    fetchRoom();
  }, [id]);

  // Hämta join-requests
  useEffect(() => {
    const fetchRequests = async () => {
      const { data, error } = await supabase
        .from("room_requests")
        .select("*")
        .eq("room_id", id)
        .eq("status", "pending");
      if (!error) setRequests(data);
    };
    fetchRequests();
  }, [id]);

  useEffect(() => {
    const currentUser = JSON.parse(localStorage.getItem("user") || "null");

    const channel = supabase
      .channel("requests-" + id)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "room_requests", filter: `room_id=eq.${id}` },
        (payload) => setRequests((prev) => [...prev, payload.new])
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "room_requests", filter: `room_id=eq.${id}` },
        (payload) => {
          if (
            payload.new.status === "accepted" &&
            payload.new.requester_email === currentUser?.email
          ) {
            setAccessStatus("approved");
          }

          if (
            payload.new.status === "denied" &&
            payload.new.requester_email === currentUser?.email
          ) {
            alert("Your request was denied.");
            navigate("/browse");
          }
        }
      )
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [id]);

  // Presence – räkna aktiva användare
  useEffect(() => {
    if (accessStatus !== "approved") return;
    const currentUser = JSON.parse(localStorage.getItem("user") || "null");
    if (!currentUser) return;

    const channel = supabase.channel("presence-" + id, {
      config: { presence: { key: currentUser.sub } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        setOnlineCount(Object.keys(channel.presenceState()).length);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ user_id: currentUser.sub });
        }
      });

    return () => supabase.removeChannel(channel);
  }, [id, accessStatus]);

  // Prenumerera på broadcast
  useEffect(() => {
    const bc = supabase
      .channel("room-broadcast-" + id)
      .on("broadcast", { event: "room-deleted" }, ({ payload }) => {
        if (payload.roomId === id) {
          navigate("/browse");
        }
      })
      .subscribe();

    broadcastRef.current = bc;

    return () => supabase.removeChannel(bc);
  }, [id]);

  // Hämta chat-historik
  useEffect(() => {
    const fetchMessages = async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .eq("room_id", id)
        .order("created_at", { ascending: true });
      if (!error) setMessages(data);
    };
    fetchMessages();
  }, [id]);

  // Realtime chat
  useEffect(() => {
    const channel = supabase
      .channel("chat-" + id)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `room_id=eq.${id}` },
        (payload) => setMessages((prev) => [...prev, payload.new])
      )
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [id]);

  // Scrolla till senaste meddelandet
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || !user) return;
    await supabase.from("messages").insert([{
      room_id: id,
      content: input,
      user_name: user.name,
      user_id: user.sub,
    }]);
    setInput("");
  };

  const acceptRequest = async (requestId) => {
    await supabase.from("room_requests").update({ status: "accepted" }).eq("id", requestId);
    setRequests((prev) => prev.filter((r) => r.id !== requestId));
  };

  const denyRequest = async (requestId) => {
  await supabase
    .from("room_requests")
    .update({ status: "denied" })
    .eq("id", requestId);

  setRequests((prev) => prev.filter((r) => r.id !== requestId));
};

  const closeRoom = async () => {
    await supabase.from("messages").delete().eq("room_id", id);
    await supabase.from("room_requests").delete().eq("room_id", id);
    await supabase.from("pomodoro").delete().eq("room_id", id);
    await supabase.from("video_state").delete().eq("room_id", id);
    await supabase.from("rooms").delete().eq("id", id);

    // Skicka via den redan prenumererade kanalen alla i rummet + browse navigeras bort
    if (broadcastRef.current) {
      await broadcastRef.current.send({
        type: "broadcast",
        event: "room-deleted",
        payload: { roomId: id },
      });
    }

    navigate("/browse");
  };

  const confirmClose = () => setShowConfirm(true);

  const bgImage = resolveBg(room?.background);
  const isOwner = room && user && room.owner_id === user.sub;
  const isDark = room?.theme === "dark";

  const t = {
    overlay: isDark ? "rgba(0,0,0,0.55)" : "rgba(0,0,0,0.35)",
    card: isDark ? "rgba(20,20,35,0.92)" : "rgba(255,255,255,0.88)",
    chatTitle: isDark ? "#a8d5b0" : "#27582a",
    msgName: isDark ? "#88cc8a" : "#4d7c4f",
    msgContent: isDark ? "#ddd" : "#333",
    msgBg: isDark ? "rgba(255,255,255,0.04)" : "transparent",
    inputBg: isDark ? "rgba(255,255,255,0.08)" : "white",
    inputColor: isDark ? "white" : "#27582a",
  };

  if (accessStatus === "checking") {
    return (
      <div style={{ ...styles.page, backgroundImage: `url(${bgImage})` }}>
        <div style={styles.overlay} />
        <div style={styles.waitingBox}>
          <p style={styles.waitingText}>Loading...</p>
        </div>
      </div>
    );
  }

  if (accessStatus === "waiting") {
    return (
      <div style={{ ...styles.page, backgroundImage: `url(${bgImage})` }}>
        <div style={styles.overlay} />
        <div style={styles.waitingBox}>
          <h2 style={styles.waitingTitle}>Waiting for approval</h2>
          <p style={styles.waitingText}>
            The room owner needs to accept your request before you can join.
          </p>
          <button style={styles.greenBtn} onClick={() => navigate("/browse")}>
            Back to Browse
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ ...styles.page, backgroundImage: `url(${bgImage})` }}>
      <div style={{ ...styles.overlay, backgroundColor: t.overlay }} />

      <div style={styles.inner}>
        {/* Top bar */}
        <div style={styles.topBar}>
          <button style={{ ...styles.greenBtn, width: "auto", justifySelf: "start" }} onClick={() => navigate("/browse")}>
            Back
          </button>
          <h2 style={styles.roomTitle}>{room?.name || "Study Room"}</h2>
          <div style={styles.topBarRight}>
            <div style={styles.onlineCounter}>
              {onlineCount} online
            </div>
            {isOwner && (
              <button style={styles.closeBtn} onClick={confirmClose}>
                Close room
              </button>
            )}
          </div>
        </div>

        {/* Join requests kmr visas bara för ägaren */}
        {isOwner && requests.length > 0 && (
          <div style={styles.requestsBox}>
            {requests.map((req) => (
              <div key={req.id} style={styles.request}>
                <span style={styles.requestText}>
                  <strong>{req.requester_name}</strong> wants to join
                </span>
                <div style={styles.requestButtons}>
                <button style={styles.acceptBtn} onClick={() => acceptRequest(req.id)}>
                  Accept
                </button>

                <button style={styles.acceptBtn} onClick={() => denyRequest(req.id)}>
                  Deny
                </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Main content */}
        <div style={styles.content}>
          {/* Left: video + pomodoro */}
          <div style={styles.left}>
            <div style={{ ...styles.card, backgroundColor: t.card }}>
              <VideoSync roomId={id} />
            </div>

          </div>

          {/* Right: chat + pomodoro */}
          <div style={styles.right}>
            <div style={{ ...styles.card, ...styles.chatCard, backgroundColor: t.card }}>
              <h3 style={{ ...styles.chatTitle, color: t.chatTitle }}>Chat</h3>

              <div style={styles.chatWindow}>
                {messages.map((msg) => (
                  <div key={msg.id} style={{ ...styles.message, backgroundColor: t.msgBg }}>
                    <span style={{ ...styles.msgName, color: t.msgName }}>{msg.user_name || "Unknown"}</span>
                    <span style={{ ...styles.msgContent, color: t.msgContent }}> {msg.content}</span>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>

              <div style={styles.chatInputRow}>
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSend()}
                  placeholder="Write here..."
                  style={{ ...styles.chatInput, backgroundColor: t.inputBg, color: t.inputColor }}
                />
                <button style={styles.sendBtn} onClick={handleSend}>
                  Send
                </button>
              </div>
            </div>

            <div style={{ ...styles.card, backgroundColor: t.card }}>
              <Pomodoro roomId={id} />
            </div>
          </div>
        </div>
      </div>

      {showConfirm && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modal}>
            <h3 style={styles.modalTitle}>Close room?</h3>
            <p style={styles.modalText}>
              The room will be permanently deleted for all users.
            </p>
            <div style={styles.modalButtons}>
              <button style={styles.cancelBtn} onClick={() => setShowConfirm(false)}>
                Cancel
              </button>
              <button style={styles.confirmBtn} onClick={closeRoom}>
                Delete room
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
    position: "relative",
  },

  overlay: {
    position: "fixed",
    inset: 0,
    backgroundColor: "rgba(0,0,0,0.35)",
    zIndex: 0,
  },

  inner: {
    position: "relative",
    zIndex: 1,
    padding: "20px 24px",
    maxWidth: "1400px",
    margin: "0 auto",
  },

  topBar: {
    display: "grid",
    gridTemplateColumns: "1fr auto 1fr",
    alignItems: "center",
    marginBottom: "16px",
  },

  roomTitle: {
    color: "white",
    fontFamily: "'Nunito', sans-serif",
    fontSize: "26px",
    margin: 0,
    textShadow: "0 1px 4px rgba(0,0,0,0.5)",
    textAlign: "center",
  },

  topBarRight: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    justifyContent: "flex-end",
  },

  onlineCounter: {
    backgroundColor: "rgba(120,120,120,0.75)",
    color: "white",
    borderRadius: "20px",
    padding: "6px 14px",
    fontSize: "14px",
    fontFamily: "'Nunito', sans-serif",
  },

  greenBtn: {
    padding: "8px 18px",
    borderRadius: "10px",
    border: "none",
    backgroundColor: "#4d7c4f",
    color: "white",
    fontSize: "16px",
    cursor: "pointer",
    fontFamily: "'Nunito', sans-serif",
    width: "fit-content",
  },

  closeBtn: {
    padding: "8px 18px",
    borderRadius: "10px",
    border: "none",
    backgroundColor: "rgba(180,40,40,0.85)",
    color: "white",
    fontSize: "14px",
    cursor: "pointer",
    fontFamily: "'Nunito', sans-serif",
    width: "fit-content",
  },

  requestsBox: {
    backgroundColor: "rgba(255,241,241,0.92)",
    borderRadius: "14px",
    padding: "12px 16px",
    marginBottom: "14px",
    border: "2px solid #f5b8b8",
  },

  request: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "8px",
  },

  requestText: {
    color: "#7a2020",
    fontSize: "14px",
  },

  acceptBtn: {
    padding: "6px 14px",
    borderRadius: "10px",
    border: "none",
    backgroundColor: "#4d7c4f",
    color: "white",
    cursor: "pointer",
    fontFamily: "'Nunito', sans-serif",
    fontSize: "13px",
  },

  content: {
    display: "flex",
    gap: "20px",
    alignItems: "flex-start",
  },

  left: {
    flex: 2,
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },

  card: {
    backgroundColor: "rgba(255,255,255,0.88)",
    borderRadius: "18px",
    padding: "16px",
    boxShadow: "0 4px 18px rgba(0,0,0,0.2)",
  },

  right: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    minWidth: "280px",
  },

  chatCard: {
    display: "flex",
    flexDirection: "column",
  },

  chatTitle: {
    margin: "0 0 10px 0",
    color: "#27582a",
    fontFamily: "'Nunito', sans-serif",
    fontSize: "20px",
  },

  chatWindow: {
    flex: 1,
    minHeight: "340px",
    maxHeight: "480px",
    overflowY: "auto",
    marginBottom: "12px",
    paddingRight: "4px",
  },

  message: {
    marginBottom: "8px",
    lineHeight: "1.4",
    fontSize: "14px",
    color: "#222",
  },

  msgName: {
    fontWeight: "bold",
    color: "#4d7c4f",
  },

  msgContent: {
    color: "#333",
  },

  chatInputRow: {
    display: "flex",
    gap: "8px",
  },

  chatInput: {
    flex: 1,
    padding: "8px 12px",
    borderRadius: "20px",
    border: "2px solid #4d7c4f",
    fontSize: "14px",
    color: "#27582a",
    outline: "none",
  },

  sendBtn: {
    padding: "8px 16px",
    borderRadius: "20px",
    border: "none",
    backgroundColor: "#4d7c4f",
    color: "white",
    cursor: "pointer",
    fontFamily: "'Nunito', sans-serif",
    fontSize: "14px",
  },

  waitingBox: {
    position: "absolute",
    top: "50%",
    left: "50%",
    transform: "translate(-50%, -50%)",
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: "18px",
    padding: "40px 36px",
    textAlign: "center",
    maxWidth: "400px",
    width: "90%",
    boxShadow: "0 8px 32px rgba(0,0,0,0.25)",
  },

  waitingTitle: {
    fontFamily: "'Nunito', sans-serif",
    color: "#27582a",
    fontSize: "22px",
    margin: "0 0 12px 0",
  },

  waitingText: {
    color: "#444",
    fontSize: "14px",
    lineHeight: "1.6",
    marginBottom: "24px",
  },

  modalBackdrop: {
    position: "fixed",
    inset: 0,
    backgroundColor: "rgba(0,0,0,0.55)",
    zIndex: 100,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  modal: {
    backgroundColor: "white",
    borderRadius: "18px",
    padding: "32px 28px",
    maxWidth: "380px",
    width: "90%",
    boxShadow: "0 8px 32px rgba(0,0,0,0.25)",
    textAlign: "center",
  },

  modalTitle: {
    fontFamily: "'Nunito', sans-serif",
    color: "#27582a",
    fontSize: "22px",
    margin: "0 0 10px 0",
  },

  modalText: {
    color: "#444",
    fontSize: "14px",
    marginBottom: "24px",
    lineHeight: "1.5",
  },

  modalButtons: {
    display: "flex",
    gap: "12px",
    justifyContent: "center",
  },

  cancelBtn: {
    padding: "10px 24px",
    borderRadius: "20px",
    border: "2px solid #4d7c4f",
    backgroundColor: "white",
    color: "#4d7c4f",
    fontSize: "14px",
    cursor: "pointer",
    fontFamily: "'Nunito', sans-serif",
  },

  confirmBtn: {
    padding: "10px 24px",
    borderRadius: "20px",
    border: "none",
    backgroundColor: "rgba(180,40,40,0.85)",
    color: "white",
    fontSize: "14px",
    cursor: "pointer",
    fontFamily: "'Nunito', sans-serif",
  },

    requestButtons: {
    display: "flex",
    gap: "8px",
  },
};

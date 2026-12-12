import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "../utils/supabaseFix";
import bg1 from "../assets/bg1.png";
import bg2 from "../assets/bg2.png";
import bg3 from "../assets/bg3.png";
import bg4 from "../assets/bg4.png";

export default function Browse() {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState([]);
  const [search, setSearch] = useState("");
  const user = JSON.parse(localStorage.getItem("user"));

  // Hämta rooms
  useEffect(() => {
    const fetchRooms = async () => {
      const { data, error } = await supabase
        .from("rooms")
        .select("*")
        .eq("is_closed", false)
        .order("created_at", { ascending: false });

      if (error) {
        console.error(error);
      } else {
        setRooms(data);
      }
    };

    fetchRooms();
  }, []);

  // uppdatering
  useEffect(() => {
    const roomsChannel = supabase
      .channel("rooms-channel")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "rooms" },
        (payload) => setRooms((prev) => [payload.new, ...prev])
      )
      .subscribe();

    const broadcastChannel = supabase
      .channel("room-broadcast-browse")
      .on("broadcast", { event: "room-deleted" }, ({ payload }) => {
        setRooms((prev) => prev.filter((r) => r.id !== payload.roomId));
      })
      .subscribe();

    return () => {
      supabase.removeChannel(roomsChannel);
      supabase.removeChannel(broadcastChannel);
    };
  }, []);

  const filteredRooms = rooms.filter((room) => {
    const matchName = room.name.toLowerCase().includes(search.toLowerCase())
    const matchTags = room.tags?.some((tag) =>
      tag.toLowerCase().includes(search.toLowerCase())
    );
    return matchName || matchTags;

  }
  );

  const getBg = (bgName) => {
    if (bgName === "bg1") return bg1;
    if (bgName === "bg2") return bg2;
    if (bgName === "bg3") return bg3;
    if (bgName === "bg4") return bg4;
    if (bgName?.startsWith("http")) return bgName;
    return bg1;
  };

  const requestToJoin = async (room) => {
    const user = JSON.parse(localStorage.getItem("user"));

    // Skicka inte dubblettförfrågan om en redan finns
    const { data: existing } = await supabase
      .from("room_requests")
      .select("id")
      .eq("room_id", room.id)
      .eq("requester_email", user?.email)
      .maybeSingle();

    if (!existing) {
      const { error } = await supabase.from("room_requests").insert([{
        room_id: room.id,
        requester_name: user?.name,
        requester_email: user?.email,
        status: "pending",
      }]);
      if (error) { alert(error.message); return; }
    }

    navigate(`/mainRoom/${room.id}`);
  };

  return (
    <div style={styles.page}>

      <button style={styles.backbutton} onClick={() => navigate("/create_or_join")}>
        Back
      </button>

      <input
        type="text"
        placeholder="Search..."
        style={styles.search}
        value={search}
        onChange={(e) => setSearch(e.target.value)} />

      <div style={styles.grid}>
        {filteredRooms.map((room) => (
          <div key={room.id} style={styles.card}>
            <div
              style={{
                ...styles.thumbnail,
                backgroundImage: `url(${getBg(room.background)})`, backgroundSize: "cover",
              }}
            >
              <div style={styles.tagsOnImage}>
                {room.tags?.map((tag, i) => (
                  <span key={i} style={styles.tag}>
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div style={styles.bottomRow}>
              <p style={styles.title}>{room.name}</p>
              <button
                style={styles.button}
                onClick={() => {
                  if (room.is_private && room.owner_id !== user?.sub) {
                    requestToJoin(room);
                  } else {
                    navigate(`/mainRoom/${room.id}`);
                  }
                }}
              >
                {room.is_private && room.owner_id !== user?.sub ? "Request to join" : "Join"}
              </button>
            </div>
          </div>
        ))}

        {filteredRooms.length === 0 && (
          <p>No rooms found...</p>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: {
    padding: "20px",
  },

  search: {
    width: "85%",
    padding: "10px",
    marginBottom: "20px",
    marginLeft: "110px",
  },

  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: "20px",
  },

  card: {
    backgroundColor: "#fff1f1",
    padding: "5px",
    display: "flex",
    flexDirection: "column",
    alignItems: "stretch",
    gap: "5px",
  },

  thumbnail: {
    width: "100%",
    height: "140px",
    backgroundColor: "#bbb",
    position: "relative",
  },

  button: {
    padding: "10px 20px",
    borderRadius: "10px",
    border: "none",
    color: "black",
    cursor: "pointer",
    fontSize: 15,
    backgroundColor: "pink",
  },

  tagsOnImage: {
    position: "absolute",
    bottom: "5px",
    left: "5px",
  },

  tag: {
    backgroundColor: "pink",
    marginRight: "8px",
    padding: "2px 5px",
  },

  bottomRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
  },

  backbutton: {
    position: "absolute",
    top: "20px",
    left: "20px",
    color: "white",
    padding: "6px 15px",
    fontSize: "20px",
    borderRadius: "10px",
    border: "none",
    backgroundColor: "#4d7c4f",
    cursor: "pointer",
    fontFamily: "'Nunito', sans-serif",
  },

};
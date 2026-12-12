import { useEffect, useRef, useState } from "react";
import { supabase } from "../utils/supabaseFix";

function extractYouTubeId(url) {
  const m = url.match(
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&?#\s]+)/
  );
  return m ? m[1] : null;
}

export default function VideoSync({ roomId }) {
  const playerRef = useRef(null);
  const isSyncingRef = useRef(false);
  const isReadyRef = useRef(false);
  const videoIdRef = useRef(null);
  const roomIdRef = useRef(roomId);
  roomIdRef.current = roomId;

  const [inputUrl, setInputUrl] = useState("");
  const [videoId, setVideoId] = useState(null);
  const [showInput, setShowInput] = useState(false);

  useEffect(() => {
    videoIdRef.current = videoId;
  }, [videoId]);

  // Ladda YouTube IFrame API
  useEffect(() => {
    if (!document.getElementById("yt-api")) {
      const script = document.createElement("script");
      script.id = "yt-api";
      script.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(script);
    }
  }, []);

  // Skapa eller uppdatera player när videoId ändras
  useEffect(() => {
    if (!videoId) return;

    const setup = () => {
      if (playerRef.current) {
        if (isReadyRef.current) {
          playerRef.current.cueVideoById(videoId);
        }
        return;
      }

      playerRef.current = new window.YT.Player("yt-mount", {
        height: "100%",
        width: "100%",
        videoId,
        playerVars: { rel: 0, modestbranding: 1 },
        events: {
          onReady: () => {
            isReadyRef.current = true;
          },
          onStateChange: async (event) => {
            if (isSyncingRef.current) return;
            const { PLAYING, PAUSED } = window.YT.PlayerState;
            if (event.data !== PLAYING && event.data !== PAUSED) return;

            await supabase.from("video_state").upsert(
              {
                room_id: roomIdRef.current,
                is_playing: event.data === PLAYING,
                playback_time: playerRef.current.getCurrentTime(),
                updated_at: new Date().toISOString(),
              },
              { onConflict: "room_id" }
            );
          },
        },
      });
    };

    if (window.YT?.Player) {
      setup();
    } else {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        setup();
      };
    }
  }, [videoId]);

  // Rensa player vid unmount
  useEffect(() => {
    return () => {
      playerRef.current?.destroy();
    };
  }, []);

  // Hämta befintligt state när man går in i rummet
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("video_state")
        .select("*")
        .eq("room_id", roomId)
        .maybeSingle();

      if (data?.url) {
        const id = extractYouTubeId(data.url);
        if (id) {
          setVideoId(id);
          setInputUrl(data.url);
        }
      }
    })();
  }, [roomId]);

  // Realtime sync lyssnar på ändringar från andra användare
  useEffect(() => {
    const channel = supabase
      .channel("video-" + roomId)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "video_state",
          filter: `room_id=eq.${roomId}`,
        },
        ({ new: data }) => {
          // Om URL:en ändrats, ladda ny video och hoppa ur – state resetas ändå
          if (data.url) {
            const id = extractYouTubeId(data.url);
            if (id && id !== videoIdRef.current) {
              setVideoId(id);
              setInputUrl(data.url);
              videoIdRef.current = id;
              return;
            }
          }

          const player = playerRef.current;
          if (!player || !isReadyRef.current) return;

          isSyncingRef.current = true;

          // Synka tid om skillnad > 2 sekunder
          if (Math.abs(player.getCurrentTime() - data.playback_time) > 2) {
            player.seekTo(data.playback_time, true);
          }

          data.is_playing ? player.playVideo() : player.pauseVideo();

          setTimeout(() => {
            isSyncingRef.current = false;
          }, 500);
        }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [roomId]);

  const handleLoad = async () => {
    const id = extractYouTubeId(inputUrl);
    if (!id) return alert("Invalid YouTube link");

    setVideoId(id);

    await supabase.from("video_state").upsert(
      {
        room_id: roomId,
        url: inputUrl,
        is_playing: false,
        playback_time: 0,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "room_id" }
    );
  };

  return (
  <div style={styles.wrapper}>
    {!videoId && !showInput && (
      <button
        style={styles.addVideoBtn}
        onClick={() => setShowInput(true)}
      >
        Add study video
      </button>
    )}

    {!videoId && showInput && (
      <div style={styles.inputRow}>
        <input
          value={inputUrl}
          onChange={(e) => setInputUrl(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleLoad()}
          placeholder="Paste YouTube link..."
          style={styles.input}
        />
        <button onClick={handleLoad} style={styles.loadBtn}>
          Load
        </button>
      </div>
    )}

    {videoId && (
      <>
        <div style={styles.inputRow}>
          <input
            value={inputUrl}
            onChange={(e) => setInputUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleLoad()}
            placeholder="Paste YouTube link..."
            style={styles.input}
          />
          <button onClick={handleLoad} style={styles.loadBtn}>
            Load
          </button>
        </div>

        <div style={styles.playerBox}>
          <div
            id="yt-mount"
            style={{ width: "100%", height: "100%" }}
          />
        </div>
      </>
    )}
  </div>
);
  
}

const styles = {
  wrapper: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  inputRow: {
    display: "flex",
    gap: "8px",
  },
  input: {
    flex: 1,
    padding: "8px 12px",
    borderRadius: "20px",
    border: "2px solid #4d7c4f",
    fontSize: "14px",
    color: "#27582a",
    outline: "none",
  },
  loadBtn: {
    padding: "8px 16px",
    borderRadius: "20px",
    border: "none",
    backgroundColor: "#4d7c4f",
    color: "white",
    fontSize: "14px",
    cursor: "pointer",
    fontFamily: "'Nunito', sans-serif",
    whiteSpace: "nowrap",
  },
  playerBox: {
    position: "relative",
    width: "100%",
    aspectRatio: "16 / 9",
    backgroundColor: "#222",
  },
  placeholder: {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#aaa",
    fontSize: "14px",
    textAlign: "center",
    padding: "20px",
    pointerEvents: "none",
  },

  addVideoBtn: {
  padding: "12px 20px",
  borderRadius: "14px",
  border: "none",
  backgroundColor: "#4d7c4f",
  color: "white",
  cursor: "pointer",
  fontSize: "15px",
  fontFamily: "'Nunito', sans-serif",
},
};

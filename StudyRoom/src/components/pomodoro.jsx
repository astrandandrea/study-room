import { useEffect, useState, useRef } from "react";
import { supabase } from "../utils/supabaseFix";

const DURATIONS = { focus: 1500, break: 300 };

export default function Pomodoro({ roomId }) {
  const [timeLeft, setTimeLeft] = useState(DURATIONS.focus);
  const [isRunning, setIsRunning] = useState(false);
  const [endTime, setEndTime] = useState(null);
  const [mode, setMode] = useState("focus");
  const didTransitionRef = useRef(false);

  const formatTime = (seconds) => {
    const min = Math.floor(seconds / 60);
    const sec = seconds % 60;
    return `${min}:${sec.toString().padStart(2, "0")}`;
  };

  const updateTimer = async (end, running, timerMode, tLeft) => {
    await supabase
      .from("pomodoro")
      .upsert(
        { room_id: roomId, end_time: end, is_running: running, mode: timerMode, time_left: tLeft },
        { onConflict: "room_id" }
      );
  };

  // Hämta initial state
  useEffect(() => {
    const fetchTimer = async () => {
      const { data } = await supabase
        .from("pomodoro")
        .select("*")
        .eq("room_id", roomId)
        .maybeSingle();

      if (data) {
        const m = data.mode || "focus";
        setMode(m);
        setIsRunning(data.is_running);
        setEndTime(data.end_time);

        if (data.is_running && data.end_time) {
          const secondsLeft = Math.max(0, Math.floor((new Date(data.end_time) - Date.now()) / 1000));
          setTimeLeft(secondsLeft);
        } else {
          setTimeLeft(data.time_left ?? DURATIONS[m]);
        }
      }
    };
    fetchTimer();
  }, [roomId]);

  // Realtime – ta emot ändringar från andra användare
  useEffect(() => {
    const channel = supabase
      .channel("pomodoro-" + roomId)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "pomodoro", filter: `room_id=eq.${roomId}` },
        ({ new: d }) => {
          const m = d.mode || "focus";
          setIsRunning(d.is_running);
          setMode(m);
          setEndTime(d.end_time);

          if (d.is_running && d.end_time) {
            const secondsLeft = Math.max(0, Math.floor((new Date(d.end_time) - Date.now()) / 1000));
            setTimeLeft(secondsLeft);
          } else {
            setTimeLeft(d.time_left ?? DURATIONS[m]);
          }
        }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [roomId]);

  // Countdown – körs lokalt baserat på end_time från DB
  useEffect(() => {
    if (!endTime || !isRunning) return;

    didTransitionRef.current = false;

    const interval = setInterval(() => {
      const secondsLeft = Math.max(0, Math.floor((new Date(endTime) - Date.now()) / 1000));
      setTimeLeft(secondsLeft);

      if (secondsLeft <= 0 && !didTransitionRef.current) {
        didTransitionRef.current = true;
        clearInterval(interval);

        const nextMode = mode === "focus" ? "break" : "focus";
        setMode(nextMode);
        setTimeLeft(DURATIONS[nextMode]);
        setIsRunning(false);
        setEndTime(null);

        updateTimer(null, false, nextMode, DURATIONS[nextMode]);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [endTime, isRunning, mode]);

  const handleStart = async () => {
    if (isRunning) return;
    const newEndTime = new Date(Date.now() + timeLeft * 1000).toISOString();
    setEndTime(newEndTime);
    setIsRunning(true);
    await updateTimer(newEndTime, true, mode, timeLeft);
  };

  const handleReset = async () => {
    setTimeLeft(DURATIONS.focus);
    setIsRunning(false);
    setEndTime(null);
    setMode("focus");
    await updateTimer(null, false, "focus", DURATIONS.focus);
  };

  return (
    <div style={styles.container}>
      <h3 style={styles.title}>Pomodoro</h3>
      <h4 style={styles.mode}>{mode === "focus" ? "Focus Session" : "Break Time"}</h4>
      <div style={{ ...styles.timer, color: mode === "focus" ? "#27582a" : "#c47a00" }}>
        {formatTime(timeLeft)}
      </div>
      <div style={styles.buttons}>
        <button style={{ ...styles.btn, opacity: isRunning ? 0.5 : 1 }} onClick={handleStart} disabled={isRunning}>
          Start
        </button>
        <button style={styles.btn} onClick={handleReset}>
          Reset
        </button>
      </div>
    </div>
  );
}

const styles = {
  container: {
    textAlign: "center",
    padding: "4px 0",
  },
  title: {
    margin: "0 0 8px 0",
    color: "#27582a",
    fontFamily: "'Nunito', sans-serif",
    fontSize: "20px",
  },
  mode: {
    margin: "0",
    color: "#4d7c4f",
    fontFamily: "'Nunito', sans-serif",
    fontSize: "16px",
  },
  timer: {
    fontSize: "36px",
    fontWeight: "bold",
    fontFamily: "'Nunito', sans-serif",
    margin: "8px 0",
  },
  buttons: {
    display: "flex",
    gap: "10px",
    justifyContent: "center",
    marginTop: "10px",
  },
  btn: {
    padding: "8px 15px",
    borderRadius: "20px",
    border: "none",
    backgroundColor: "#4d7c4f",
    color: "white",
    fontSize: "14px",
    cursor: "pointer",
    fontFamily: "'Nunito', sans-serif",
  },
};

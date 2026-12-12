import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../utils/supabaseFix";
import bg1 from "../assets/bg1.png";
import bg2 from "../assets/bg2.png";
import bg3 from "../assets/bg3.png";
import bg4 from "../assets/bg4.png";
import background from "../assets/createroombg.png";

function CreateRoom() {
  const navigate = useNavigate();
  const [roomName, setRoomName] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState([]);
  const [selectedBg, setSelectedBg] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadedUrl, setUploadedUrl] = useState(null);
  const [theme, setTheme] = useState("light");
  const user = JSON.parse(localStorage.getItem("user"));

  const addTag = () => {
  if (tagInput !== "") {
    setTags([...tags, tagInput]);
    setTagInput("");
  }
  };

  const removeTag = (indexToRemove) => {
  setTags(tags.filter((_, index) => index !== indexToRemove));
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);

    const sanitized = file.name.replace(/\s+/g, "_").replace(/[^a-zA-Z0-9._-]/g, "");
    const fileName = `${Date.now()}-${sanitized}`;

    const { error } = await supabase.storage
      .from("room-backgrounds")
      .upload(fileName, file);

    if (error) {
      setUploading(false);
      alert("Upload failed, please try again.");
      return;
    }

    const { data } = supabase.storage
      .from("room-backgrounds")
      .getPublicUrl(fileName);

    setUploadedUrl(data.publicUrl);
    setSelectedBg(data.publicUrl);
    setUploading(false);
  };

  const handleCreate = async () => {
    if (!roomName) return;

    await supabase.from("rooms").insert([{
      name: roomName,
      background: selectedBg,
      tags: tags,
      is_private: isPrivate,
      owner_id: user?.sub,
      theme: theme,
    }])
    
  const { data } = await supabase
    .from("rooms")
    .select("*")
    .eq("owner_id", user?.sub)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

    navigate(`/mainRoom/${data.id}`);
  };

  return (
    <div style={styles.page}>
      <button style={styles.backbutton} onClick={() => navigate("/create_or_join")}> Back </button>
      <div style={styles.container}>
        <div style={styles.leftBox}>
          <h2>Create Room</h2>

          < input style={styles.input}
            type="text"
            placeholder="Room name..."
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
          />


          {/* tag input */}
        <div style={styles.inputTag}>

          <input style={styles.input}
            type="text"
            placeholder="Room tags..."
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                addTag();
              }
            }}
          />

            <button style={styles.createButton} onClick={addTag}>
              Add
            </button>

          </div>

          <div style={styles.tags}>
            {tags.map((tag, i) => (
              <span key={i} style={styles.oneTag}>{tag} 
              <button style={styles.removeTagButton} onClick={() => removeTag(i)}>
                ×
              </button>
              </span>
            ))}
          </div>

          <label style={styles.privateOption}>
            <input
              type="checkbox"
              checked={isPrivate}
              onChange={(e) => setIsPrivate(e.target.checked)}
            />
            Private room
          </label>

          <div>
            <h2>Choose Theme</h2>
            <div style={styles.themeRow}>
              <button
                onClick={() => setTheme("light")}
                style={{
                  ...styles.themeBtn,
                  ...(theme === "light" ? styles.themeBtnSelected : {}),
                  backgroundColor: "#f5f0e8",
                  color: "#27582a",
                }}
              >
                Light
              </button>
              <button
                onClick={() => setTheme("dark")}
                style={{
                  ...styles.themeBtn,
                  ...(theme === "dark" ? styles.themeBtnSelected : {}),
                  backgroundColor: "#1e1e2e",
                  color: "#a8d5b0",
                }}
              >
                Dark
              </button>
            </div>
          </div>

        </div>
        <div style={styles.rightBox}>

          <div style={styles.backgroundArea}>

            <h2>Choose background</h2>


            <div style={styles.bgGrid}>
              {[
                { img: bg1, name: "bg1" },
                { img: bg2, name: "bg2" },
                { img: bg3, name: "bg3" },
                { img: bg4, name: "bg4" },
              ].map((bg, i) => (
                <img
                  key={i}
                  src={bg.img}
                  onClick={() => setSelectedBg(bg.name)}
                  style={{
                    ...styles.bgImage,
                    ...(selectedBg === bg.name && styles.selectedBg),
                  }}
                />
              ))}

              <label
                style={{
                  ...styles.bgImage,
                  backgroundImage: uploadedUrl ? `url(${uploadedUrl})` : "none",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  opacity: uploading ? 0.6 : 1,
                  cursor: uploading ? "not-allowed" : "pointer",
                  ...(selectedBg === uploadedUrl && uploadedUrl ? styles.selectedBg : {}),
                }}
              >
                <span style={styles.uploadLabel}>
                  {uploading
                    ? "Uploading..."
                    : uploadedUrl
                    ? "✓ Change image"
                    : "+ Upload image"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  style={{ display: "none" }}
                  disabled={uploading}
                />
              </label>
            </div>


          </div>
          <button style={styles.createButton} onClick={handleCreate}>Add room</button>
        </div>


      </div>
    </div>

  );
}

const styles = {
  page: {
    backgroundImage: `url(${background})`,
    backgroundRepeat: "no-repeat",
    backgroundSize: "cover",
    backgroundPosition: "center",
    height: "100vh",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    gap: "20px",
    color: "#27582a",
  },

  container: {
    width: "90%",
    maxWidth: "1050px",
    minHeight: "600px",
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "40px",
  },

  leftBox: {
    display: "flex",
    flexDirection: "column",
    gap: "20px",
  },

  rightBox: {
    display: "flex",
    flexDirection: "column",
    gap: "20px",
  },

  backgroundArea: {
    display: "flex",
    flexDirection: "column",
    gap: "15px",
  },

  bgGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, 1fr)",
    gap: "10px",
  },

  bgImage: {
    width: "100%",
    height: "150px",
    objectFit: "cover",
    cursor: "pointer",
    borderRadius: "22px",
    backgroundColor: "white",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
  },

  uploadLabel: {
    backgroundColor: "rgba(0,0,0,0.45)",
    color: "white",
    padding: "4px 10px",
    borderRadius: "10px",
    fontSize: "13px",
    fontFamily: "'Nunito', sans-serif",
  },

  tagsContainer: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
  },

  input: {
    width: "80%",
    padding: "12px 16px",
    borderRadius: "20px",
    border: "2px solid #4d7c4f",
    color: "#27582a",
    fontSize: "15px",
  },

  createButton: {
    width: "120px",
    padding: "10px 18px",
    borderRadius: "15px",
    border: "none",
    backgroundColor: "#4d7c4f",
    color: "white",
    fontSize: "15px",
    cursor: "pointer",
  },

  privateOption: {
    display: "flex",
  },

  selectedBg: {
    border: "4px solid #4d7c4f",
    borderRadius: "22px",
    boxShadow: "0 0 12px rgba(77,124,79,0.4)",
  },

  inputTag: {
  display: "flex",
  gap: "10px",
  alignItems: "center",
  },

  tags: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    width: "100%",
  },

  oneTag: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "8px 10px",
    borderRadius: "22px",
    border: "2px solid #4d7c4f",
    backgroundColor: "white",
    color: "#27582a",
  },

  removeTagButton: {
    border: "none",
    backgroundColor: "transparent",
    color: "#27582a",
    fontSize: "20px",
    cursor: "pointer",
    padding: "0",
  },

  themeLabel: {
    margin: "0 0 10px 0",
    fontSize: "15px",
    color: "#27582a",
    fontFamily: "'Nunito', sans-serif",
  },

  themeRow: {
    display: "flex",
    gap: "12px",
  },

  themeBtn: {
    width: "180px",
    padding: "14px 10px",
    borderRadius: "14px",
    border: "2px solid transparent",
    fontSize: "15px",
    cursor: "pointer",
    fontFamily: "'Nunito', sans-serif",
    fontWeight: "bold",
  },

  themeBtnSelected: {
    border: "3px solid #4d7c4f",
    boxShadow: "0 0 10px rgba(77,124,79,0.45)",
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

export default CreateRoom;
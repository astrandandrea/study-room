import React from "react";
import { useNavigate } from "react-router-dom";
import background from "../assets/background2.png";

function Home() {
  const navigate = useNavigate();

  return (
    <div style={styles.page}>
      <button style={styles.button} onClick={() => navigate("/login")}>Start Studying</button>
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
    color: "black",
  },

  button: {
    width: "190px",
    padding: "10px 18px",
    borderRadius: "15px",
    border: "none",
    backgroundColor: "#4d7c4f",
    color: "white",
    fontSize: "20px",
    cursor: "pointer",
    fontFamily: "'Nunito', sans-serif",
  },
};

export default Home;
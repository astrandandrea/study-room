import React from "react";
import { useNavigate } from "react-router-dom";
import background from "../assets/createorjoinBG.png";


export default function CreateOrJoin() {

  const navigate = useNavigate();

  return (
    <div style={styles.page}>

      <button style={styles.backbutton} onClick={() => navigate("/")}> 
        Back 
      </button>
      
      <button style={styles.button} onClick={() => navigate("/createRoom")}>
        <span style={styles.button1}>Create Room</span>
      </button>
        <span style={styles.button2}>Create your own study room</span>


      <button style={styles.button} onClick={() => navigate("/browse")}>
        <span style={styles.button1}>Join room</span>
      </button>
        <span style={styles.button2}>Join an existing study room</span>
    </div>
  );
}
const styles = {

  page: {
    height: "100vh",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    gap: "20px",
    backgroundImage: `url(${background})`,
    backgroundRepeat: "no-repeat",
    backgroundSize: "cover",
    backgroundPosition: "center",
  },

  button: {
    color: "white",
    padding: "12px 40px",
    borderRadius: "10px",
    border: "none",
    backgroundColor: "#4d7c4f",
    cursor: "pointer",
    fontFamily: "'Nunito', sans-serif",
  },

  button1: {
    fontSize: "26px",
    fontFamily: "'Nunito', sans-serif",
    border: "none",    
  },

  button2: {
    fontSize: "14px",
    fontFamily: "'Nunito', sans-serif",
    border: "none",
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
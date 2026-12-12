// localStorage.clear()

import { useNavigate } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { jwtDecode } from "jwt-decode";
import { useEffect } from "react";

export default function LogIn() {
  const navigate = useNavigate();

  useEffect(() => {
    const user = localStorage.getItem("user");
    if (user) {
      navigate("/create_or_join");
    }
  }, []);

  return (
    <div style={styles.page}>
      <h2>Log In with Google</h2>

      <GoogleLogin
        onSuccess={(credentialResponse) => {

          const token = credentialResponse.credential;
          const user = jwtDecode(token);

          localStorage.setItem("token", token);
          localStorage.setItem("user", JSON.stringify(user));

          navigate("/create_or_join");
          window.location.reload();
        }}
      />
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
    color: "black",
  },
};
export default function ProfilePic() {
    
  const user = JSON.parse(localStorage.getItem("user"));

  if (!user) return null;
  return (
        <img src={user.picture} alt="profile" referrerPolicy="no-referrer"
        style={{
        position: "absolute",
        width: "50px",
        height: "50px",
        top: "15px",
        right: "20px",
        borderRadius: "50%",

}}
    />
);

}
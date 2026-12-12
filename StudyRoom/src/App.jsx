import { BrowserRouter, Routes, Route } from "react-router-dom";

import Home from "./pages/home";
import LogIn from "./pages/login";
import CreateOrJoin from "./pages/create_or_join";
import Browse from "./pages/browse";
import CreateRoom from "./pages/createRoom";
import ProfilePic from "./ProfilePic";
import MainRoom from "./pages/mainRoom";

function App() {
  return (
    <BrowserRouter>
      <ProfilePic />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<LogIn />} />
        <Route path="/create_or_join" element={<CreateOrJoin />} />
        <Route path="/browse" element={<Browse />} />
        <Route path="/createRoom" element={<CreateRoom />} />
          <Route path="/mainRoom/:id" element={<MainRoom />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
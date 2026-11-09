import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Login from "./auth/login/Login.jsx";
import Register from "./auth/register/Register.jsx";
import ForgotPassword from "./auth/forgot-password/ForgotPassword.jsx";
import OtpVerification from "./auth/forgot-password/OtpVerification.jsx";
import ResetPassword from "./auth/forgot-password/ResetPassword.jsx";
import Home from "./home/Home.jsx";
import Profile from "./profile/Profile.jsx";
import Events from "./events/Events.jsx";
import ClassroomPage from "./classroom/ClassroomPage.jsx";
import CompetitionsPage from "./competitions/CompetitionsPage.jsx";
import PlacementPage from "./placement/PlacementPage.jsx";
import CampusPage from "./campus/CampusPage.jsx";
import ClubsSocietiesPage from "./clubs-societies/ClubsSocietiesPage.jsx";
import AnnouncementsPage from "./announcements/AnnouncementsPage.jsx";
import { AdminRoute } from "./admin/Admin.jsx";
import SubjectsPage from "./subjects/SubjectsPage.jsx";
import ClubCommunityPage from "./club-community/ClubCommunityPage.jsx";
import FacultyPage from "./faculty/FacultyPage.jsx";
import MessagesPage from "./messages/MessagesPage.jsx";
import AppLayout from "./home/AppLayout.jsx";
import "./App.css";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/verify-otp" element={<OtpVerification />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/admin" element={<AdminRoute />} />
        <Route element={<AppLayout />}>
          <Route path="/home" element={<Home />} />
          <Route path="/events" element={<Events />} />
          <Route path="/campus" element={<CampusPage />} />
          <Route path="/classrooms-labs" element={<ClassroomPage />} />
          <Route path="/competitions" element={<CompetitionsPage />} />
          <Route path="/placements" element={<PlacementPage />} />
          <Route path="/clubs-societies" element={<ClubsSocietiesPage />} />
          <Route path="/club-community" element={<ClubCommunityPage />} />
          <Route path="/announcements" element={<AnnouncementsPage />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/profile/:userId" element={<Profile />} />
          <Route path="/subjects" element={<SubjectsPage />} />
          <Route path="/faculty" element={<FacultyPage />} />
          <Route path="/messages" element={<MessagesPage />} />
          <Route path="/subjects/new" element={<SubjectsPage />} />
          <Route path="/subjects/my-upload" element={<SubjectsPage />} />
          <Route path="/subjects/:subjectId" element={<SubjectsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;

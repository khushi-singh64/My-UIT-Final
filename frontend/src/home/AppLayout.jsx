import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar.jsx";
import Topbar from "./Topbar.jsx";
import HomeRightSidebar from "./HomeRightSidebar.jsx";
import { LayoutActionsProvider } from "./AppLayoutContext.jsx";
import "./Home.css";

function activeNavigation(pathname) {
  if (pathname.startsWith("/profile")) return "Profile";
  if (pathname.startsWith("/subjects")) return "Subjects";
  if (pathname.startsWith("/faculty")) return "Faculty";
  return ({
    "/home": "Home",
    "/events": "Events",
    "/campus": "Campus",
    "/classrooms-labs": "Classrooms & Labs",
    "/competitions": "Competitions",
    "/placements": "Placements",
    "/clubs-societies": "Clubs & Societies",
    "/club-community": "Club Community",
    "/announcements": "Announcements",
    "/faculty": "Faculty",
  })[pathname] || "Home";
}

export default function AppLayout() {
  const { pathname } = useLocation();
  const [topbarActions, setTopbarActions] = useState({});
  const showRightSidebar = !pathname.startsWith("/profile");
  return <LayoutActionsProvider setActions={setTopbarActions}>
    <main className="home-page app-shell">
      <Topbar onCreate={topbarActions.onCreate} onAddSubject={topbarActions.onAddSubject} onAddFaculty={topbarActions.onAddFaculty} createLabel={topbarActions.createLabel} />
      <div className={`home-dashboard ${showRightSidebar ? "home-dashboard--with-right" : "home-dashboard--profile"}`}>
        <Sidebar activeItem={activeNavigation(pathname)} />
        <Outlet />
        {showRightSidebar && <HomeRightSidebar />}
      </div>
    </main>
  </LayoutActionsProvider>;
}

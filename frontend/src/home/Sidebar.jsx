import Icon from "./Icon.jsx";
import { Link } from "react-router-dom";

const navigation = [
  ["Home", "home"],
  ["Profile", "user"],
  ["Subjects", "book"],
  ["Faculty", "users"],
  ["Events", "calendar"],
  ["Competitions", "trophy"],
  ["Placements", "briefcase"],
  ["Campus", "campus"],
  ["Classrooms & Labs", "lab"],
  ["Clubs & Societies", "users"],
  ["Club Community", "discussion"],
  ["Q&A / Discussions", "discussion"],
  ["Announcements", "megaphone"],
];

const routes = {
  Home: "/home",
  Profile: "/profile",
  Subjects: "/subjects",
  Faculty: "/faculty",
  Events: "/events",
  Campus: "/campus",
  "Classrooms & Labs": "/classrooms-labs",
  Competitions: "/competitions",
  Placements: "/placements",
  "Clubs & Societies": "/clubs-societies",
  "Club Community": "/club-community",
  Announcements: "/announcements",
};

export default function Sidebar({ activeItem = "Home" }) {
  return (
    <aside className="home-sidebar" aria-label="Main navigation">
      <nav className="home-nav">
        {navigation.map(([label, icon]) => {
          const className = `home-nav-link${label === activeItem ? " active" : ""}`;
          const navigationContent = (
            <>
              <Icon name={icon} />
              <span>{label}</span>
            </>
          );

          if (routes[label]) {
            return (
              <Link className={className} to={routes[label]} key={label}>
                {navigationContent}
              </Link>
            );
          }

          return (
            <a
              className={className}
              href="#"
              key={label}
              onClick={(event) => event.preventDefault()}
            >
              {navigationContent}
            </a>
          );
        })}
      </nav>
    </aside>
  );
}

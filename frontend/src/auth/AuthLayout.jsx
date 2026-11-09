import campusImage from "../assets/campus.jpeg";

export default function AuthLayout({ children }) {
  return (
    <main className="page auth-page">
      <section className="auth-layout">
        <aside className="auth-image-panel">
          <img className="auth-image" src={campusImage} alt="Campus" />
        </aside>
        <section className="auth-panel">{children}</section>
      </section>
    </main>
  );
}

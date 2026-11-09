import { useEffect, useRef, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { getTokenClaims } from "../auth/token.js";
import Icon from "../home/Icon.jsx";
import { createFacultyMember, deleteFacultyMember, encodeFacultyPhoto, getFacultyMembers, updateFacultyMember } from "./facultyApi.js";
import "./faculty.css";

const EMPTY_FORM = { fullName: "", teachingArea: "", experienceYears: "", designation: "" };
const ACADEMIC_YEARS = ["First Year", "Second Year", "Third Year", "Fourth Year"];
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function FacultyForm({ member, onClose, onSaved }) {
  const [form, setForm] = useState(() => member ? { fullName: member.fullName, teachingArea: member.teachingArea, experienceYears: String(member.experienceYears), designation: member.designation, academicYears: member.academicYears || [] } : { ...EMPTY_FORM, academicYears: [] });
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(member?.photoUrl || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  function toggleAcademicYear(year) {
    setForm((current) => ({ ...current, academicYears: current.academicYears.includes(year) ? current.academicYears.filter((item) => item !== year) : [...current.academicYears, year] }));
  }

  async function selectPhoto(file) {
    if (!file) return;
    if (!allowedTypes.has(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Choose a JPG, PNG, or WebP photo under 5 MB.");
      return;
    }
    setError("");
    try {
      const encoded = await encodeFacultyPhoto(file);
      setPhotoFile(encoded);
      setPhotoPreview(encoded.data);
    } catch (selectionError) {
      setError(selectionError.message);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (savingRef.current) return;
    if (!form.fullName.trim() || !form.teachingArea.trim() || form.experienceYears === "" || !form.designation.trim()) {
      setError("Complete all required fields before saving.");
      return;
    }
    const experienceYears = Number(form.experienceYears);
    if (!Number.isInteger(experienceYears) || experienceYears < 0 || experienceYears > 80) {
      setError("Teaching experience must be a whole number from 0 to 80.");
      return;
    }
    if (!form.academicYears.length || form.academicYears.some((year) => !ACADEMIC_YEARS.includes(year))) {
      setError("Select one or more valid academic years.");
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      const payload = { ...form, experienceYears, photo: photoFile, academicYears: form.academicYears };
      const saved = member ? await updateFacultyMember(member.id, payload) : await createFacultyMember(payload);
      onSaved(saved, Boolean(member));
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return <div className="faculty-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
    <section className="faculty-modal" role="dialog" aria-modal="true" aria-labelledby="faculty-form-title">
      <header><div><p>FACULTY DIRECTORY</p><h2 id="faculty-form-title">{member ? "Edit faculty member" : "Add a faculty member"}</h2></div><button type="button" aria-label="Close form" disabled={saving} onClick={onClose}>×</button></header>
      <form onSubmit={submit}>
        <label className="faculty-photo-picker"><span className="faculty-form-photo">{photoPreview ? <img src={photoPreview} alt="Faculty photo preview" /> : <Icon name="user" size={30} />}</span><span><strong>{photoPreview ? "Change photo" : "Add a photo"}</strong><small>JPG, PNG, or WebP · up to 5 MB</small><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => selectPhoto(event.target.files?.[0])} /></span></label>
        <div className="faculty-form-grid">
          <label>Full name<input required maxLength={120} value={form.fullName} onChange={(event) => update("fullName", event.target.value)} /></label>
          <label>Subject / teaching area<input required maxLength={160} value={form.teachingArea} onChange={(event) => update("teachingArea", event.target.value)} placeholder="e.g. Computer Science" /></label>
          <label>Teaching experience (years)<input required type="number" min="0" max="80" step="1" value={form.experienceYears} onChange={(event) => update("experienceYears", event.target.value)} /></label>
          <label>Designation / position<input required maxLength={120} value={form.designation} onChange={(event) => update("designation", event.target.value)} placeholder="e.g. Assistant Professor" /></label>
        </div>
        <fieldset className="faculty-year-fieldset"><legend>Academic year(s) <span>Required</span></legend><div className="faculty-year-options">{ACADEMIC_YEARS.map((year) => <label key={year}><input type="checkbox" checked={form.academicYears.includes(year)} onChange={() => toggleAcademicYear(year)} /><span>{year}</span></label>)}</div></fieldset>
        {error && <p className="faculty-error" role="alert">{error}</p>}
        <footer><button className="faculty-secondary-button" type="button" disabled={saving} onClick={onClose}>Cancel</button><button className="faculty-primary-button" type="submit" disabled={saving}>{saving ? "Saving…" : member ? "Save changes" : "Save faculty member"}</button></footer>
      </form>
    </section>
  </div>;
}

export default function FacultyPage() {
  const claims = getTokenClaims();
  const role = claims?.role?.toUpperCase();
  const canView = ["PUBLIC", "STUDENT", "TEACHER", "ADMIN"].includes(role);
  const canCreate = ["TEACHER", "ADMIN"].includes(role);
  const [searchParams, setSearchParams] = useSearchParams();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [editingMember, setEditingMember] = useState(null);
  const [selectedYear, setSelectedYear] = useState(ACADEMIC_YEARS[0]);
  const createOpen = searchParams.get("create") === "1";

  useEffect(() => {
    if (!canView) return undefined;
    let active = true;
    getFacultyMembers().then((result) => { if (active) setMembers(result); }).catch((loadError) => { if (active) setError(loadError.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [canView]);

  if (!canView) return <Navigate to="/home" replace />;
  function closeForm() { setSearchParams((current) => { const next = new URLSearchParams(current); next.delete("create"); return next; }, { replace: true }); }
  function saved(member, wasEdited) {
    setMembers((current) => (wasEdited ? current.map((item) => item.id === member.id ? member : item) : [...current, member]).sort((a, b) => a.fullName.localeCompare(b.fullName)));
    const savedYears = Array.isArray(member.academicYears) ? member.academicYears : [];
    if (savedYears.length && !savedYears.includes(selectedYear)) setSelectedYear(savedYears[0]);
    setNotice(`${member.fullName} was ${wasEdited ? "updated in" : "added to"} the Faculty Directory.`);
    setError("");
    setEditingMember(null);
    closeForm();
    getFacultyMembers()
      .then((latestMembers) => setMembers(latestMembers.sort((a, b) => a.fullName.localeCompare(b.fullName))))
      .catch((refreshError) => setError(`Saved successfully, but the directory could not be refreshed: ${refreshError.message}`));
  }
  async function remove(member) {
    if (!window.confirm("Are you sure you want to delete this faculty member? This action cannot be undone.")) return;
    setDeletingId(member.id);
    setError("");
    try {
      await deleteFacultyMember(member.id);
      setMembers((current) => current.filter((item) => item.id !== member.id));
      setNotice(`${member.fullName} was deleted from the Faculty Directory.`);
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setDeletingId("");
    }
  }

  const assignedMembers = members.filter((member) => Array.isArray(member.academicYears) && member.academicYears.includes(selectedYear));
  const unassignedMembers = members.filter((member) => !Array.isArray(member.academicYears) || member.academicYears.length === 0);
  function renderMember(member) {
    return <article className="faculty-card" key={member.id}>
      <div className="faculty-photo">{member.photoUrl ? <img src={member.photoUrl} alt={member.fullName} /> : <Icon name="user" size={40} />}</div>
      <div className="faculty-card-details"><h2>{member.fullName}</h2><p className="faculty-area">{member.teachingArea}</p><p className="faculty-experience">{member.experienceYears} {member.experienceYears === 1 ? "year" : "years"} teaching experience</p><span className="faculty-designation">{member.designation}</span><div className="faculty-year-badges">{member.academicYears?.length ? member.academicYears.map((year) => <span className="faculty-year-badge" key={year}>{year}</span>) : <span className="faculty-year-badge faculty-year-unspecified">Year not specified</span>}</div>{(member.canEdit || member.canDelete) && <div className="faculty-card-actions">{member.canEdit && <button className="faculty-edit-button" type="button" onClick={() => setEditingMember(member)}>Edit</button>}{member.canDelete && <button className="faculty-delete-button" type="button" disabled={deletingId === member.id} onClick={() => remove(member)} aria-label={`Delete ${member.fullName}`}>{deletingId === member.id ? "Deleting…" : <><Icon name="close" size={15} /> Delete</>}</button>}</div>}</div>
    </article>;
  }

  return <section className="home-content faculty-content">
    <header className="faculty-heading"><div><p className="faculty-eyebrow">MY-UIT DIRECTORY</p><h1>Faculty</h1><p>Meet the people who teach and support our campus community.</p></div></header>
    {notice && <p className="faculty-notice" role="status">{notice}</p>}
    {error && <p className="faculty-error" role="alert">{error}</p>}
    {loading && <p className="faculty-state" role="status">Loading faculty…</p>}
    {!loading && <nav className="faculty-year-tabs" aria-label="Filter faculty by academic year">{ACADEMIC_YEARS.map((year) => <button type="button" key={year} aria-pressed={selectedYear === year} className={selectedYear === year ? "selected" : ""} onClick={() => setSelectedYear(year)}>{year}</button>)}</nav>}
    {!loading && !error && assignedMembers.length === 0 && <div className="faculty-empty"><span><Icon name="users" size={26} /></span><h2>No faculty listed for {selectedYear}</h2><p>Faculty members assigned to this academic year will appear here.</p></div>}
    {!loading && !error && assignedMembers.length > 0 && <div className="faculty-grid">{assignedMembers.map(renderMember)}</div>}
    {!loading && !error && unassignedMembers.length > 0 && <section className="faculty-unassigned-section"><h2>Year not specified</h2><p>These existing faculty records have no academic year assigned yet.</p><div className="faculty-grid">{unassignedMembers.map(renderMember)}</div></section>}
    {createOpen && canCreate && <FacultyForm key="create-faculty" onClose={closeForm} onSaved={saved} />}
    {editingMember && editingMember.canEdit && <FacultyForm key={editingMember.id} member={editingMember} onClose={() => setEditingMember(null)} onSaved={saved} />}
  </section>;
}

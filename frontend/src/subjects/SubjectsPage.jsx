import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { getTokenClaims } from "../auth/token.js";
import Icon from "../home/Icon.jsx";
import { useAppLayoutActions } from "../home/AppLayoutContext.jsx";
import { addMaterials, createSubject, deleteMaterial, encodeFile, getMyUploads, getSubject, getSubjects } from "./subjectsApi.js";
import "./subjects.css";

const BRANCHES = ["CSE", "AI & ML", "Data Science"];
const BRANCH_DESCRIPTIONS = { "CSE": "Computer Science and Engineering", "AI & ML": "Artificial Intelligence and Machine Learning", "Data Science": "" };
const BRANCH_ICONS = { "CSE": "book", "AI & ML": "lab", "Data Science": "campus" };
const SEMESTERS = Array.from({ length: 8 }, (_value, index) => `Semester ${index + 1}`);
const EMPTY_FORM = { name: "", code: "", description: "", syllabus: "", branches: [], semester: "" };
const isTeacher = () => getTokenClaims()?.role?.toUpperCase() === "TEACHER";
const subjectHref = (branch, semester) => `/subjects${branch ? `?branch=${encodeURIComponent(branch)}${semester ? `&semester=${encodeURIComponent(semester)}` : ""}` : ""}`;

function SubjectFrame({ children }) {
  return <section className="home-content subject-content">{!isTeacher() && <nav className="subject-section-nav" aria-label="Subject section navigation"><Link to="/subjects" className="subject-section-home"><Icon name="book" size={18} /><span>Subject Library</span></Link></nav>}{children}</section>;
}

function SectionHeading({ eyebrow = "MY-UIT LEARNING", title, description, children }) {
  return <div className="subject-heading"><div><p className="subject-eyebrow">{eyebrow}</p><h1>{title}</h1>{description && <p>{description}</p>}</div>{children}</div>;
}

function SubjectCreate() {
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY_FORM);
  const [cover, setCover] = useState(null); const [coverPreview, setCoverPreview] = useState("");
  const [materials, setMaterials] = useState([]); const [preview, setPreview] = useState(false); const [error, setError] = useState(""); const [saving, setSaving] = useState(false);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  async function chooseCover(file) {
    if (!file) return;
    if (!new Set(["image/jpeg", "image/png", "image/webp"]).has(file.type) || file.size > 5 * 1024 * 1024) { setError("Choose a JPG, PNG, or WebP cover under 5 MB."); return; }
    setError(""); setCover(await encodeFile(file)); setCoverPreview(URL.createObjectURL(file));
  }
  async function chooseMaterials(category, fileList) {
    const files = Array.from(fileList || []); if (!files.length) return;
    try { const next = await Promise.all(files.map(async (file) => ({ ...(await encodeFile(file)), category }))); setMaterials((current) => [...current, ...next].slice(0, 10)); setError(""); }
    catch (e) { setError(e.message); }
  }
  const complete = form.name.trim() && form.code.trim() && form.description.trim() && form.syllabus.trim() && form.branches.length && form.semester;
  async function submit(event) {
    event.preventDefault(); setError(""); if (!complete) { setError("Complete all required fields and select at least one branch."); return; }
    setSaving(true);
    try { const subject = await createSubject({ ...form, cover, materials }); navigate(`/subjects/${subject.id}?branch=${encodeURIComponent(form.branches[0])}&semester=${encodeURIComponent(form.semester)}`, { replace: true }); }
    catch (e) { setError(e.message); } finally { setSaving(false); }
  }
  return <><SectionHeading eyebrow="TEACHER WORKSPACE" title="Add a subject" description="Share a course with every branch where it is taught." />
    <form className="subject-form" onSubmit={submit}>
      <section className="subject-form-section"><h2>Subject information</h2><div className="subject-form-grid"><label>Subject name<input required maxLength="120" value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="e.g. Engineering Mathematics" /></label><label>Subject code<input required maxLength="32" value={form.code} onChange={(e) => update("code", e.target.value)} placeholder="e.g. MA101" /></label><label className="subject-wide">Description<textarea required maxLength="3000" rows="3" value={form.description} onChange={(e) => update("description", e.target.value)} /></label><label className="subject-wide">Syllabus / topics<textarea required maxLength="10000" rows="5" value={form.syllabus} onChange={(e) => update("syllabus", e.target.value)} placeholder="Add topics on separate lines for easy reading" /></label></div></section>
      <section className="subject-form-section"><h2>Book cover</h2><div className="subject-cover-control">{coverPreview ? <img src={coverPreview} alt="Book cover preview" /> : <div className="subject-cover-placeholder">Cover preview</div>}<div><p>JPG, PNG, or WebP · up to 5 MB</p><label className="subject-file-button">{cover ? "Replace cover" : "Choose cover image"}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => chooseCover(e.target.files?.[0])} /></label></div></div></section>
      <section className="subject-form-section"><h2>Who can see this subject?</h2><fieldset className="subject-option-list"><legend>Branches <span>(select one or more)</span></legend>{BRANCHES.map((branch) => <label key={branch}><input type="checkbox" checked={form.branches.includes(branch)} onChange={(e) => update("branches", e.target.checked ? [...form.branches, branch] : form.branches.filter((item) => item !== branch))} />{branch}</label>)}</fieldset><label className="subject-semester-select">Semester<select required value={form.semester} onChange={(e) => update("semester", e.target.value)}><option value="">Select semester</option>{SEMESTERS.map((semester) => <option key={semester}>{semester}</option>)}</select></label></section>
      <section className="subject-form-section"><h2>Study materials <span className="subject-optional">Optional</span></h2><p className="subject-help">You can add more Notes and PYQs later from the subject details.</p><div className="subject-material-pickers">{["Notes", "PYQ"].map((category) => <label className="subject-file-button" key={category}>Add {category}<input type="file" multiple accept={category === "Notes" ? ".pdf,.txt,.doc,.docx" : ".pdf,.jpg,.jpeg,.png"} onChange={(e) => chooseMaterials(category, e.target.files)} /></label>)}</div>{materials.length > 0 && <ul className="subject-picked-files">{materials.map((file, index) => <li key={`${file.name}-${index}`}><span><b>{file.category}</b> · {file.name}</span><button type="button" onClick={() => setMaterials((current) => current.filter((_, i) => i !== index))}>Remove</button></li>)}</ul>}</section>
      <section className="subject-form-section"><div className="subject-section-heading"><div><h2>Preview</h2><p className="subject-help">Check how students will see this subject.</p></div><button className="subject-secondary-button" type="button" onClick={() => setPreview((value) => !value)}>{preview ? "Hide preview" : "Show preview"}</button></div>{preview && <article className="subject-preview-card">{coverPreview ? <img src={coverPreview} alt="Selected book cover" /> : <div className="subject-cover-placeholder">Book cover</div>}<div><span className="subject-eyebrow">SUBJECT PREVIEW</span><h2>{form.name || "Subject name"}</h2><strong className="subject-code">{form.code || "SUBJECT CODE"}</strong><p>{form.description || "Subject description will appear here."}</p><h3>Syllabus / Topics</h3><p className="subject-syllabus-preview">{form.syllabus || "Topics will appear here."}</p><p className="subject-tags">{form.branches.join(" · ") || "Select branches"} {form.semester && ` · ${form.semester}`}</p></div></article>}</section>
      {error && <p className="subject-error" role="alert">{error}</p>}<footer className="subject-form-actions"><Link className="subject-secondary-button" to="/subjects">Cancel</Link><button className="subject-primary-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Create subject"}</button></footer>
    </form></>;
}

function BranchSelect({ onSelect }) {
  return <><SectionHeading title="Choose your branch" description="Start with your programme to find the right course materials." /><div className="subject-branch-grid">{BRANCHES.map((branch, index) => <button className={`subject-branch-card subject-branch-${index + 1}`} key={branch} onClick={() => onSelect(branch)}><span className="subject-branch-icon"><Icon name={BRANCH_ICONS[branch]} size={27} /></span><span><strong>{branch}</strong><small>{["Computer Science & Engineering", "Artificial Intelligence & Machine Learning", "Data Science"][index]}</small></span><Icon name="chevron" size={17} /></button>)}</div><div className="subject-illustration-note"><span className="subject-illustration-stack"><i /><i /><i /></span><span><strong>Your study space, in one place</strong><small>Explore subject notes, syllabus topics, and past papers.</small></span></div></>;
}

function SemesterSelect({ branch, onSelect }) {
  const branchDescription = BRANCH_DESCRIPTIONS[branch];
  return <><Link className="subject-back-link" to="/subjects">← All branches</Link><SectionHeading title="Choose Semester" description={`Branch: ${branch}${branchDescription ? ` — ${branchDescription}` : ""}`} /><div className="subject-semester-layout"><div className="subject-semester-grid">{SEMESTERS.map((semester) => <button className="subject-semester-card" key={semester} onClick={() => onSelect(semester)}><strong>{semester}</strong><Icon name="chevron" size={16} /></button>)}</div></div></>;
}

function SubjectList({ branch, semester, onBack }) {
  const navigate = useNavigate(); const [subjects, setSubjects] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  useEffect(() => { let active = true; getSubjects({ branch, semester }).then((data) => { if (active) setSubjects(data); }).catch((e) => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [branch, semester]);
  return <><button type="button" className="subject-back-link subject-back-button" onClick={onBack}>← {branch} semesters</button><SectionHeading title={`${branch} · ${semester}`} description="Select a subject to open its study space." />{error && <p className="subject-error" role="alert">{error}</p>}{loading && <p className="subject-message" role="status">Loading subjects…</p>}{!loading && !error && (subjects.length ? <div className="subject-card-grid">{subjects.map((subject, index) => <button className={`subject-card subject-card-tint-${index % 4}`} key={subject.id} onClick={() => navigate(`/subjects/${subject.id}?branch=${encodeURIComponent(branch)}&semester=${encodeURIComponent(semester)}`)}>{subject.coverUrl ? <img src={subject.coverUrl} alt={`${subject.name} book cover`} /> : <div className="subject-cover-placeholder"><Icon name="book" size={35} /></div>}<span className="subject-card-info"><strong>{subject.name}</strong><b>{subject.code}</b><small>{subject.branches.join(" · ")}</small></span></button>)}</div> : !loading && !error && <div className="subject-empty subject-no-results"><span className="subject-empty-icon"><Icon name="book" size={25} /></span><h2>No subjects here yet</h2><p>There are no subjects for {branch} · {semester} yet. Please check again later.</p></div>)}</>;
}

function MaterialsList({ subject, category, materials, onDeleted }) {
  const [error, setError] = useState("");
  async function remove(file) {
    if (!window.confirm(`Delete “${file.fileName}”? This removes the file from this subject.`)) return;
    setError(""); try { await deleteMaterial(subject.id, file.id); onDeleted(file.id); } catch (e) { setError(e.message); }
  }
  const items = materials.filter((item) => item.category === category);
  return <>{error && <p className="subject-error" role="alert">{error}</p>}{items.length ? <ul className="subject-material-list">{items.map((file) => <li key={file.id}><div className="subject-file-icon"><Icon name="document" size={20} /></div><div className="subject-file-meta"><strong>{file.fileName}</strong><span>Uploaded by {file.teacherName} · {new Date(file.uploadedAt).toLocaleDateString()}</span></div><a className="subject-secondary-button" href={file.fileUrl} target="_blank" rel="noreferrer">View / download</a>{file.canDelete && <button className="subject-delete-button" type="button" onClick={() => remove(file)} aria-label={`Delete ${file.fileName}`}>Delete</button>}</li>)}</ul> : <div className="subject-empty subject-material-empty"><span className="subject-empty-icon"><Icon name={category === "Notes" ? "document" : "pyq"} size={23} /></span><h2>{category === "Notes" ? "No notes available yet" : "No previous year papers yet"}</h2><p>New {category === "Notes" ? "study notes" : "question papers"} will appear here when teachers share them.</p></div>}</>;
}

function SubjectDetail() {
  const { subjectId } = useParams(); const [search] = useSearchParams(); const teacher = isTeacher();
  const [subject, setSubject] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [section, setSection] = useState(""); const [uploadCategory, setUploadCategory] = useState("Notes"); const [selectedFiles, setSelectedFiles] = useState([]); const [uploading, setUploading] = useState(false); const [notice, setNotice] = useState("");
  const branch = search.get("branch") || ""; const semester = search.get("semester") || ""; const returnUrl = branch && semester ? subjectHref(branch, semester) : "/subjects";
  useEffect(() => { let active = true; getSubject(subjectId).then((data) => { if (active) { setSubject(data); setError(""); } }).catch((e) => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [subjectId]);
  async function upload() {
    if (!selectedFiles.length) return; setUploading(true); setError("");
    try { const files = await Promise.all(selectedFiles.map(async (file) => ({ ...(await encodeFile(file)), category: uploadCategory }))); const created = await addMaterials(subjectId, files); setSubject((current) => ({ ...current, materials: [...created, ...current.materials] })); setSelectedFiles([]); setNotice(`${created.length} file${created.length === 1 ? "" : "s"} uploaded.`); }
    catch (e) { setError(e.message); } finally { setUploading(false); }
  }
  if (loading) return <p className="subject-message" role="status">Loading subject…</p>;
  if (!subject) return <><Link className="subject-back-link" to={returnUrl}>← Back to subjects</Link><p className="subject-error" role="alert">{error || "Subject not found."}</p></>;
  const materials = subject.materials || [];
  return <><Link className="subject-back-link" to={returnUrl}>← Back to {branch ? `${branch} ${semester}` : "subjects"}</Link><header className="subject-detail-hero">{subject.coverUrl ? <img src={subject.coverUrl} alt={`${subject.name} book cover`} /> : <div className="subject-cover-placeholder"><Icon name="book" size={35} /></div>}<div><p className="subject-eyebrow">{subject.branches.join(" · ")} · {subject.semester}</p><h1>{subject.name}</h1><strong className="subject-code">{subject.code}</strong><p>{subject.description}</p></div></header>
    <SectionHeading eyebrow="SUBJECT STUDY SPACE" title="What do you need?" description="Choose a section to explore this subject." />
    <div className="subject-section-cards">{[{ name: "Notes", icon: "document", caption: "Class notes and study files" }, { name: "Syllabus", icon: "syllabus", caption: "Topics covered in this course" }, { name: "PYQ", icon: "pyq", caption: "Previous year question papers" }].map((item) => <button key={item.name} className={`subject-section-card ${section === item.name ? "selected" : ""}`} onClick={() => setSection(item.name)}><span className="subject-section-icon"><Icon name={item.icon} size={23} /></span><span><strong>{item.name}</strong><small>{item.caption}</small></span><Icon name="chevron" size={16} /></button>)}</div>
    {error && <p className="subject-error" role="alert">{error}</p>}{notice && <p className="subject-notice" role="status">{notice}</p>}
    {section === "Syllabus" && <section className="subject-detail-panel"><div className="subject-panel-heading"><span className="subject-section-icon"><Icon name="syllabus" /></span><div><p className="subject-eyebrow">COURSE OUTLINE</p><h2>Syllabus & topics</h2></div></div><div className="subject-syllabus">{subject.syllabus.split(/\r?\n/).filter(Boolean).map((line, index) => <p key={index}><span>{String(index + 1).padStart(2, "0")}</span>{line}</p>)}</div></section>}
    {(section === "Notes" || section === "PYQ") && <section className="subject-detail-panel"><div className="subject-panel-heading"><span className="subject-section-icon"><Icon name={section === "Notes" ? "document" : "pyq"} /></span><div><p className="subject-eyebrow">SUBJECT MATERIALS</p><h2>{section === "PYQ" ? "Previous year question papers" : "Class notes"}</h2></div></div>{teacher && <div className="subject-upload-panel"><div className="subject-upload-controls"><label>Category<select value={uploadCategory} onChange={(e) => setUploadCategory(e.target.value)}><option>Notes</option><option>PYQ</option></select></label><label className="subject-file-button">Choose {uploadCategory} files<input type="file" multiple accept={uploadCategory === "Notes" ? ".pdf,.txt,.doc,.docx" : ".pdf,.jpg,.jpeg,.png"} onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))} /></label><button className="subject-primary-button" type="button" onClick={upload} disabled={uploading || !selectedFiles.length}>{uploading ? "Uploading…" : "Upload files"}</button></div>{selectedFiles.length > 0 && <p>{selectedFiles.length} file(s) selected: {selectedFiles.map((file) => file.name).join(", ")}</p>}</div>}<MaterialsList subject={subject} category={section} materials={materials} onDeleted={(id) => setSubject((current) => ({ ...current, materials: current.materials.filter((file) => file.id !== id) }))} /></section>}
  </>;
}

function MyUpload() {
  const [data, setData] = useState({ subjects: [], materials: [] }); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  useEffect(() => { let active = true; getMyUploads().then((result) => { if (active) setData(result); }).catch((e) => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  const materialGroups = data.materials.reduce((groups, file) => {
    const id = file.subject.id;
    if (!groups[id]) groups[id] = { subject: file.subject, files: [] };
    groups[id].files.push(file);
    return groups;
  }, {});
  async function remove(subjectId, materialId, fileName) {
    if (!window.confirm(`Delete “${fileName}”? This removes the file from this subject.`)) return;
    try { await deleteMaterial(subjectId, materialId); setData((current) => ({ ...current, materials: current.materials.filter((file) => file.id !== materialId) })); }
    catch (e) { setError(e.message); }
  }
  return <><SectionHeading eyebrow="TEACHER WORKSPACE" title="My Upload" description="Your subjects and the study materials you have shared." />{error && <p className="subject-error" role="alert">{error}</p>}{loading && <p className="subject-message" role="status">Loading your uploads…</p>}{!loading && !error && <>
    <section className="subject-upload-group"><div className="subject-upload-group-heading"><span className="subject-section-icon"><Icon name="book" /></span><div><h2>Subjects I created</h2><p>{data.subjects.length} subject{data.subjects.length === 1 ? "" : "s"}</p></div></div>{data.subjects.length ? <div className="subject-owned-grid">{data.subjects.map((subject) => <Link className="subject-owned-card" key={subject.id} to={`/subjects/${subject.id}` }><span className="subject-owned-book"><Icon name="book" size={21} /></span><span><strong>{subject.name}</strong><b>{subject.code}</b><small>{subject.branches.join(" · ")} · {subject.semester}</small></span><Icon name="chevron" size={16} /></Link>)}</div> : <p className="subject-upload-empty">You have not created any subjects yet.</p>}</section>
    <section className="subject-upload-group"><div className="subject-upload-group-heading"><span className="subject-section-icon"><Icon name="empty" /></span><div><h2>Files I uploaded</h2><p>Only your Notes and PYQs, grouped by subject.</p></div></div>{Object.keys(materialGroups).length ? <div className="subject-my-files">{Object.values(materialGroups).map(({ subject, files }) => <article className="subject-my-subject" key={subject.id}><h3><Link to={`/subjects/${subject.id}?branch=${encodeURIComponent(subject.branches[0] || "")}&semester=${encodeURIComponent(subject.semester)}`}>{subject.name} <span>{subject.code}</span></Link><small>{subject.branches.join(" · ")} · {subject.semester}</small></h3>{["Notes", "PYQ"].map((category) => <div className="subject-my-category" key={category}><h4>{category}</h4>{files.filter((file) => file.category === category).length ? files.filter((file) => file.category === category).map((file) => <div className="subject-my-file" key={file.id}><div className="subject-file-icon"><Icon name={category === "Notes" ? "document" : "pyq"} size={19} /></div><div className="subject-file-meta"><strong>{file.fileName}</strong><span>Uploaded {new Date(file.uploadedAt).toLocaleDateString()}</span></div><a className="subject-secondary-button" href={file.fileUrl} target="_blank" rel="noreferrer">View</a><button className="subject-delete-button" type="button" onClick={() => remove(subject.id, file.id, file.fileName)}>Delete</button></div>) : <p className="subject-upload-empty">No {category} uploaded by you for this subject.</p>}</div>)}</article>)}</div> : <p className="subject-upload-empty">You have not uploaded any Notes or PYQs yet.</p>}</section>
  </>}</>;
}

function SubjectBrowse() {
  const [search, setSearch] = useSearchParams();
  const branch = search.get("branch") || ""; const semester = search.get("semester") || "";
  const selectBranch = (value) => setSearch({ branch: value });
  const selectSemester = (value) => setSearch({ branch, semester: value });
  return !branch ? <BranchSelect onSelect={selectBranch} /> : !semester ? <SemesterSelect branch={branch} onSelect={selectSemester} /> : <SubjectList key={`${branch}-${semester}`} branch={branch} semester={semester} onBack={() => setSearch({ branch })} />;
}

export default function SubjectsPage() {
  const { subjectId } = useParams(); const location = useLocation(); const navigate = useNavigate();
  const teacher = isTeacher();
  const addSubject = useCallback(() => navigate("/subjects/new"), [navigate]);
  useAppLayoutActions(teacher && !location.pathname.endsWith("/new") ? addSubject : undefined, undefined, "Add Subject");
  if (location.pathname.endsWith("/my-upload")) return teacher ? <Navigate to="/subjects" replace /> : <SubjectFrame><p className="subject-error" role="alert">My Upload is available to Teachers only.</p></SubjectFrame>;
  if (location.pathname.endsWith("/new")) return isTeacher() ? <SubjectFrame><SubjectCreate /></SubjectFrame> : <SubjectFrame><SubjectBrowse /></SubjectFrame>;
  return <SubjectFrame>{subjectId ? <SubjectDetail /> : <><SubjectBrowse />{teacher && <MyUpload />}</>}</SubjectFrame>;
}

// Update prefixes here when UIT confirms its College ID formats. Both the
// frontend and backend import this module so validation stays in sync.
export const COLLEGE_ID_PREFIXES = Object.freeze({
  student: "5124",
  teacher: "2007",
});

export const COLLEGE_ID_LENGTH = 8;

export function getCollegeIdRole(value) {
  const collegeId = String(value || "").trim();
  const prefix = Object.entries(COLLEGE_ID_PREFIXES).find(([role, candidate]) =>
    collegeId.startsWith(candidate) &&
    new RegExp(`^${candidate}\\d{${COLLEGE_ID_LENGTH - candidate.length}}$`).test(collegeId),
  )?.[0];
  return prefix || null;
}

export function getCollegeIdPattern() {
  const alternatives = Object.values(COLLEGE_ID_PREFIXES).map((prefix) =>
    `${prefix}\\d{${COLLEGE_ID_LENGTH - prefix.length}}`,
  );
  return `(?:${alternatives.join("|")})`;
}

import { createContext, useContext, useEffect } from "react";

const LayoutActionsContext = createContext(null);

export function LayoutActionsProvider({ children, setActions }) {
  return <LayoutActionsContext.Provider value={setActions}>{children}</LayoutActionsContext.Provider>;
}

export function useAppLayoutActions(onCreate, onAddSubject, createLabelOrAddFaculty = "Create post", addFacultyCallback) {
  const setActions = useContext(LayoutActionsContext);
  const createLabel = typeof createLabelOrAddFaculty === "string" ? createLabelOrAddFaculty : "Create post";
  const onAddFaculty = typeof createLabelOrAddFaculty === "function" ? createLabelOrAddFaculty : addFacultyCallback;
  useEffect(() => {
    if (!setActions) return undefined;
    setActions({ onCreate, onAddSubject, onAddFaculty, createLabel });
    return () => setActions({});
  }, [setActions, onCreate, onAddSubject, onAddFaculty, createLabel]);
}

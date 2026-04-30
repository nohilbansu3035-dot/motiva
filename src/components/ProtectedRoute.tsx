import { Navigate, useLocation } from "react-router-dom";
import { isAuthed } from "@/lib/auth";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  if (!isAuthed()) return <Navigate to="/" state={{ from: location }} replace />;
  return <>{children}</>;
}

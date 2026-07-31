import { useEffect } from "react";
import { useLocation } from "wouter";

// Auth is now handled by Clerk — redirect to /sign-in
export default function Login() {
  const [, setLocation] = useLocation();
  useEffect(() => { setLocation("/sign-in", { replace: true }); }, []);
  return null;
}

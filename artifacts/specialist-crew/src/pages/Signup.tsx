import { useEffect } from "react";
import { useLocation } from "wouter";

// Auth is now handled by Clerk — redirect to /sign-up
export default function Signup() {
  const [, setLocation] = useLocation();
  useEffect(() => { setLocation("/sign-up", { replace: true }); }, []);
  return null;
}

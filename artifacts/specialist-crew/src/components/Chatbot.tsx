import { useState, useRef, useEffect } from "react";
import styles from "../styles/chatbot.module.css";
import { Link } from "wouter";

type Message = {
  id: string;
  role: "ai" | "user";
  content: string;
};

const mockAIResponses = [
  "That sounds amazing! What is your target audience or main market?",
  "Interesting. We usually use modern stacks like Next.js for these platforms due to their speed. Do you have a timeline in mind?",
  "Perfect, I understand your vision. I believe we can build an incredible premium experience for you.",
];

export default function Chatbot() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      role: "ai",
      content: "Hi! I'm the Specialist Crew AI. Tell me, what digital product do you have in mind?",
    },
  ]);
  const [input, setInput] = useState("");
  const [showAuthWall, setShowAuthWall] = useState(false);
  const [mockIndex, setMockIndex] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  const initialMessage: Message = {
    id: "1",
    role: "ai",
    content: "Hi! I'm the Specialist Crew AI. Tell me, what digital product do you have in mind?",
  };

  const handleClear = () => {
    setMessages([initialMessage]);
    setInput("");
    setMockIndex(0);
    setShowAuthWall(false);
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (!input.trim()) return;

    const userMessage: Message = { id: Date.now().toString(), role: "user", content: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");

    setTimeout(() => {
      if (mockIndex < mockAIResponses.length) {
        const aiMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: "ai",
          content: mockAIResponses[mockIndex],
        };
        setMessages((prev) => [...prev, aiMessage]);
        setMockIndex((prev) => prev + 1);

        if (mockIndex === mockAIResponses.length - 1) {
          setTimeout(() => setShowAuthWall(true), 1500);
        }
      }
    }, 1000);
  };

  return (
    <div className={styles.chatContainer}>
      <div className={styles.chatHeader}>
        <span>AI Product Consultant</span>
        <button className={styles.clearBtn} onClick={handleClear} title="Start over">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="1 4 1 10 7 10"/>
            <path d="M3.51 15a9 9 0 1 0 .49-3.51"/>
          </svg>
          New chat
        </button>
      </div>

      <div className={styles.messageArea} ref={scrollRef}>
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`${styles.message} ${
              msg.role === "ai" ? styles.aiMessage : styles.userMessage
            }`}
          >
            {msg.content}
          </div>
        ))}
      </div>

      <div className={styles.inputArea}>
        <input
          type="text"
          className={styles.inputField}
          placeholder="Type about your idea..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          disabled={showAuthWall}
        />
        <button className={styles.sendBtn} onClick={handleSend} disabled={showAuthWall || !input.trim()} aria-label="Send">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="22" y1="2" x2="11" y2="13"/>
            <polygon points="22 2 15 22 11 13 2 9 22 2"/>
          </svg>
        </button>
      </div>

      {showAuthWall && (
        <div className={styles.authWall}>
          <h3 className={styles.authWallTitle}>We have enough information!</h3>
          <p className={styles.authWallDesc}>
            To save this conversation, build a quote, and prepare a development plan for your project, please sign in or create an account.
          </p>
          <div className={styles.authButtons}>
            <Link href="/login" className={styles.signInBtn}>
              Sign In / Sign Up
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

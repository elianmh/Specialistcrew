"use client";

import { useState, useRef, useEffect } from "react";
import styles from "./Chatbot.module.css";
import { signIn, useSession } from "next-auth/react";

type Message = {
  id: string;
  role: "ai" | "user";
  content: string;
};

// Simulador de IA. En el futuro esto se reemplaza por fetch a /api/chat
const mockAIResponses = [
  "That sounds amazing! What is your target audience or main market?",
  "Interesting. We usually use modern stacks like Next.js for these platforms due to their speed. Do you have a timeline in mind?",
  "Perfect, I understand your vision. I believe we can build an incredible premium experience for you."
];

export default function Chatbot() {
  const { data: session } = useSession();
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

  useEffect(() => {
    // Auto-scroll al fondo cuando hay nuevos mensajes
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (!input.trim()) return;

    const userMessage: Message = { id: Date.now().toString(), role: "user", content: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");

    // Simulate AI thinking and replying
    setTimeout(() => {
      if (mockIndex < mockAIResponses.length) {
        const aiMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: "ai",
          content: mockAIResponses[mockIndex],
        };
        setMessages((prev) => [...prev, aiMessage]);
        setMockIndex((prev) => prev + 1);

        // Si la IA ya dio su respuesta final, mostramos el muro
        if (mockIndex === mockAIResponses.length - 1) {
          setTimeout(() => setShowAuthWall(true), 1500);
        }
      }
    }, 1000);
  };

  return (
    <div className={styles.chatContainer}>
      <div className={styles.chatHeader}>
        AI Product Consultant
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
        <button className={styles.sendBtn} onClick={handleSend} disabled={showAuthWall || !input.trim()}>
          Send
        </button>
      </div>

      {showAuthWall && (
        <div className={styles.authWall}>
          <h3 className={styles.authWallTitle}>We have enough information!</h3>
          <p className={styles.authWallDesc}>
            To save this conversation, build a quote, and prepare a development plan for your project, please sign in or create an account.
          </p>
          <div className={styles.authButtons}>
            <button 
              className={styles.signInBtn}
              onClick={() => signIn()}
            >
              Sign In / Sign Up
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

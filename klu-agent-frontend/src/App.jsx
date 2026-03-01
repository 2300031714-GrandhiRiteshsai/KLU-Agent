import { useState, useEffect, useRef } from "react";

export default function App() {

  // =========================
  // 🔐 AUTH STATE
  // =========================
  const [isLoggedIn, setIsLoggedIn] = useState(
    !!localStorage.getItem("token")
  );
  const [isRegistering, setIsRegistering] = useState(false);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  // =========================
  // 💬 CHAT STATE
  // =========================
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);

  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // =========================
  // 🔐 LOGIN
  // =========================
  const handleLogin = async () => {
    try {
      const formData = new URLSearchParams();
      formData.append("username", username);
      formData.append("password", password);
      formData.append("grant_type", "password");

      const res = await fetch("http://127.0.0.1:8000/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: formData
      });

      const data = await res.json();

      if (res.ok && data.access_token) {
        localStorage.setItem("token", data.access_token);
        setIsLoggedIn(true);
      } else {
        alert("Invalid credentials");
      }
    } catch (err) {
      console.error(err);
      alert("Login failed");
    }
  };

  // =========================
  // 📝 REGISTER
  // =========================
  const handleRegister = async () => {
    try {
      const res = await fetch("http://127.0.0.1:8000/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          username,
          password
        })
      });

      const data = await res.json();

      if (res.ok) {
        alert("Registration successful! Please login.");
        setIsRegistering(false);
        setUsername("");
        setPassword("");
      } else {
        alert(data.detail || "Registration failed");
      }

    } catch (err) {
      console.error(err);
      alert("Registration failed");
    }
  };

  // =========================
  // 🔄 LOAD CONVERSATIONS
  // =========================
  useEffect(() => {
    const loadConversations = async () => {
      const token = localStorage.getItem("token");
      if (!token) return;

      const res = await fetch("http://127.0.0.1:8000/conversations", {
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });

      if (!res.ok) return;

      const data = await res.json();
      setConversations(Array.isArray(data) ? data : []);
    };

    if (isLoggedIn) {
      loadConversations();
    }
  }, [isLoggedIn]);

  // =========================
  // 📂 LOAD SINGLE CONVERSATION
  // =========================
  const loadConversation = async (id) => {
    const token = localStorage.getItem("token");

    const res = await fetch(
      `http://127.0.0.1:8000/conversations/${id}`,
      {
        headers: {
          "Authorization": `Bearer ${token}`
        }
      }
    );

    if (!res.ok) return;

    const data = await res.json();

    if (!Array.isArray(data)) return;

    const formatted = [];

    data.forEach(chat => {
      formatted.push({ sender: "user", text: chat.question });
      formatted.push({ sender: "bot", text: chat.answer });
    });

    setMessages(formatted);
    setSelectedConversation(id);
  };

  // =========================
  // 💬 SEND MESSAGE
  // =========================
  const sendMessage = async () => {
    if (!input.trim()) return;

    const currentQuestion = input;

    setMessages(prev => [
      ...prev,
      { sender: "user", text: currentQuestion }
    ]);

    setInput("");
    setLoading(true);

    try {
      const token = localStorage.getItem("token");

      const res = await fetch("http://127.0.0.1:8000/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          question: currentQuestion,
          conversation_id: selectedConversation
        })
      });

      if (!res.ok) throw new Error("Server error");

      const data = await res.json();

      setMessages(prev => [
        ...prev,
        { sender: "bot", text: data.answer }
      ]);

      // If new conversation created
      if (!selectedConversation) {
        setSelectedConversation(data.conversation_id);

        const convoRes = await fetch("http://127.0.0.1:8000/conversations", {
          headers: {
            "Authorization": `Bearer ${token}`
          }
        });

        const convoData = await convoRes.json();
        setConversations(Array.isArray(convoData) ? convoData : []);
      }

    } catch (error) {
      console.error(error);
      setMessages(prev => [
        ...prev,
        { sender: "bot", text: "⚠ Backend not reachable." }
      ]);
    }

    setLoading(false);
  };

  // =========================
  // 🔐 AUTH UI (LOGIN / REGISTER)
  // =========================
  if (!isLoggedIn) {
    return (
      <div className="page">
        <div className="chatCard">
          <h2>KLU Gen-AI Chatbot</h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              isRegistering ? handleRegister() : handleLogin();
            }}
            style={{ display: "flex", flexDirection: "column", gap: "10px" }}
          >
            <input
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />

            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            <button type="submit">
              {isRegistering ? "Register" : "Login"}
            </button>
          </form>

          <p style={{ marginTop: "15px", fontSize: "14px" }}>
            {isRegistering
              ? "Already have an account?"
              : "Don't have an account?"}
            <span
              onClick={() => setIsRegistering(!isRegistering)}
              style={{
                marginLeft: "6px",
                color: "#6366f1",
                cursor: "pointer",
                fontWeight: "bold"
              }}
            >
              {isRegistering ? "Login" : "Register"}
            </span>
          </p>

        </div>
      </div>
    );
  }

  // =========================
  // 💬 MAIN UI
  // =========================
  return (
    <div style={{ display: "flex", height: "100vh" }}>

      {/* SIDEBAR */}
      <div style={{
        width: "250px",
        background: "#1e293b",
        color: "white",
        padding: "15px",
        display: "flex",
        flexDirection: "column"
      }}>
        <h3>Chats</h3>

        <button
          onClick={() => {
            setSelectedConversation(null);
            setMessages([]);
          }}
          style={{
            width: "100%",
            marginBottom: "10px",
            padding: "8px"
          }}
        >
          + New Chat
        </button>

        <div style={{ flex: 1, overflowY: "auto" }}>
          {Array.isArray(conversations) &&
            conversations.map(c => (
              <div
                key={c.id}
                onClick={() => loadConversation(c.id)}
                style={{
                  padding: "8px",
                  cursor: "pointer",
                  background:
                    selectedConversation === c.id ? "#334155" : "transparent"
                }}
              >
                {c.title}
              </div>
            ))}
        </div>

        <button
          onClick={() => {
            localStorage.removeItem("token");
            setIsLoggedIn(false);
          }}
          style={{
            marginTop: "10px",
            background: "#ff4d4d",
            color: "white",
            border: "none",
            padding: "8px",
            width: "100%"
          }}
        >
          Logout
        </button>
      </div>

      {/* CHAT AREA */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>

        <div style={{
          padding: "15px 20px",
          borderBottom: "1px solid #e5e7eb",
          background: "#ffffff"
        }}>
          <h2 style={{ margin: 0 }}>KLU Gen-AI Chatbot</h2>
        </div>

        <div style={{ flex: 1, padding: "20px", overflowY: "auto" }}>
          {messages.map((msg, i) => (
            <div key={i} className={`msg ${msg.sender}`}>
              {msg.text}
            </div>
          ))}

          {loading && <div>Typing...</div>}
          <div ref={chatEndRef} />
        </div>

        <div style={{
          padding: "15px",
          borderTop: "1px solid #e5e7eb",
          display: "flex",
          gap: "10px"
        }}>
          <input
            style={{ flex: 1 }}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            placeholder="Ask something..."
          />
          <button onClick={sendMessage} disabled={loading}>
            Send
          </button>
        </div>

      </div>

    </div>
  );
}
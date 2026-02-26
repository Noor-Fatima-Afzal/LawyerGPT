import { useEffect, useState } from "react";
import axios from "axios";
import "./history.css"; // Updated to a dedicated CSS file

export default function History() {
  const [chatHistory, setChatHistory] = useState([]);

  useEffect(() => {
    axios
      .get("http://127.0.0.1:5002/history?session_id=123")
      .then((response) => {
        if (response.data && Array.isArray(response.data.history)) {
          const messages = response.data.history;
          let history = [];
          let lastQuery = "";

          messages.forEach((chat) => {
            if (chat.role === "human") {
              lastQuery = chat.content; // Store human query
            } else if (chat.role === "ai" && lastQuery) {
              history.push({ query: lastQuery, response: chat.content }); // Pair with AI response
              lastQuery = ""; // Reset for next message
            }
          });

          setChatHistory(history);
        } else {
          setChatHistory([{ query: "", response: "❌ No history found." }]);
        }
      })
      .catch(() => {
        setChatHistory([{ query: "", response: "❌ Failed to load history." }]);
      });
  }, []);

  return (
    <div className="history-container">
      <h1 className="history-header">📜 Chat History</h1>
      <div className="history-list">
        {chatHistory.length > 0 ? (
          <ul>
            {chatHistory.map((chat, index) => (
              <li key={index} className="history-item">
                <div className="history-query">🧑‍💬 <strong>{chat.query}</strong></div>
                <div className="history-response">🤖 {chat.response}</div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="no-history">No history available.</p>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import { FaHistory, FaCog, FaBook, FaUser } from "react-icons/fa"; // Imported FaUser
import "./category.css";

const formatResponse = (text) => {
  text = text.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/(\d+\.)\s(.*?)(?=\d+\.|\n|$)/g, "<li>$2</li>");
  text = text.replace(/(<li>.*?<\/li>)/g, "<ul>$1</ul>");
  text = text.replace(/\n/g, "<br/>");
  return text;
};

export default function Category() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryParams = new URLSearchParams(location.search);
  const name = queryParams.get("name");

  const [books, setBooks] = useState([]);
  const [query, setQuery] = useState("");
  const [chatHistory, setChatHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const storedChatHistory = localStorage.getItem(`chatHistory-${name}`);
    if (storedChatHistory) {
      setChatHistory(JSON.parse(storedChatHistory));
    }
  }, [name]);

  useEffect(() => {
    if (chatHistory.length > 0) {
      localStorage.setItem(`chatHistory-${name}`, JSON.stringify(chatHistory));
    }
  }, [chatHistory, name]);

  useEffect(() => {
    if (name) {
      axios
        .get(`http://127.0.0.1:5002/books?category=${encodeURIComponent(name)}`)
        .then((response) => {
          if (response.data.error) {
            setError(response.data.error);
            setBooks([]);
          } else {
            setBooks(response.data.books || []);
            setError(null);
          }
        })
        .catch(() => {
          setError("❌ Failed to fetch books. Please try again.");
          setBooks([]);
        });
    }
  }, [name]);

  const handleNavigation = (path) => {
    navigate(path);
  };

  const handleQuery = async () => {
    if (!query.trim()) return;
    setLoading(true);

    try {
      const res = await axios.post("http://127.0.0.1:5002/query", { category: name, query });
      const newChat = { 
        query, 
        response: formatResponse(res.data.response), 
        references: res.data.references || [] 
      };
      setChatHistory((prev) => [...prev, newChat]);
      setQuery(""); // Clear input field
    } catch {
      setChatHistory((prev) => [
        ...prev,
        { query, response: formatResponse("❌ Error fetching response."), references: [] },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="category-container">
      {/* Sidebar */}
      <div className="sidebar">
        <div className="sidebar-header">
          <h2>📂 {name}</h2>
        </div>

        {/* Sidebar Footer - Buttons at the bottom */}
        <div className="sidebar-footer">
          <button className="sidebar-button" onClick={() => handleNavigation("/history")}>
            <FaHistory /> History
          </button>
          <button
            className="sidebar-button"
            onClick={() => navigate("/books", { state: { category: name } })}
          >
            <FaBook /> Books
          </button>
          <button className="sidebar-button" onClick={() => handleNavigation("/settings")}>
            <FaCog /> Settings
          </button>
        </div>
      </div>

      {/* Chatbox */}
      <div className="chat-container">
        {/* Profile Icon */}
        <div className="profile-icon" onClick={() => navigate("/profile")}>
          <FaUser />
        </div>

        <div className="chat-history">
          {chatHistory.map((chat, index) => (
            <div key={index} className="chat-wrapper">
              <div className="chat-message user-message">
                <p>{chat.query}</p>
              </div>
              <div className="chat-message ai-message">
                <p><strong>📌 Answer:</strong></p>
                <p dangerouslySetInnerHTML={{ __html: formatResponse(chat.response) }} />
              </div>
            </div>
          ))}
        </div>

        {/* Input Box */}
        <div className="input-box">
          <textarea
            className="chat-input"
            placeholder="Enter your question..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleQuery();
              }
            }}
          />
          <button onClick={handleQuery} className="chat-button" disabled={loading}>
            {loading ? "Processing..." : "Submit"}
          </button>
        </div>
      </div>
    </div>
  );
}

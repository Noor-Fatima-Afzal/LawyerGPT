import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom"; // Import useNavigate
import axios from "axios";
import "./books.css";

export default function Books() {
  const location = useLocation();
  const navigate = useNavigate();
  const category = location.state?.category;  // Retrieve category from state

  const [books, setBooks] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!category) return; // Avoid API calls if no category is selected

    axios
      .get(`http://127.0.0.1:5002/books?category=${encodeURIComponent(category)}`)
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
  }, [category]);

  const handleDownload = (book) => {
    const downloadUrl = `http://127.0.0.1:5002/download?category=${encodeURIComponent(category)}&book=${encodeURIComponent(book)}`;
    window.open(downloadUrl, "_blank");
  };

  return (
    <div>
      <h2>📚 Books in {category || "Unknown Category"}</h2>
      
      {!category ? (
        <p>❌ No category selected. <button onClick={() => navigate(-1)}>Go Back</button></p>
      ) : error ? (
        <p className="error-message">{error}</p>
      ) : books.length === 0 ? (
        <p>No books found.</p>
      ) : (
        <ul>
          {books.map((book, index) => (
            <li key={index} className="book-item">
              <span className="book-name">{book}</span>
              <button className="download-button" onClick={() => handleDownload(book)}>
                ⬇️
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

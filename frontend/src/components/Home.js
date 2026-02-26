import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "./Home.css";

export default function Home() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    console.log("Fetching categories from API...");

    axios.get("http://127.0.0.1:5002/categories")
      .then(response => {
        console.log("API Response:", response);

        // Check if response data is valid JSON
        if (typeof response.data !== "object") {
          console.error("Error: Response is not valid JSON", response.data);
          setError("⚠️ Invalid response from server. Please check API.");
          setLoading(false);
          return;
        }

        console.log("Categories received:", response.data.categories);
        setCategories(response.data.categories || []);
        setLoading(false);
      })
      .catch(error => {
        console.error("Error fetching categories:", error);
        setLoading(false);

        if (error.response) {
          console.log("Full error response:", error.response);

          if (error.response.status === 404) {
            setError("⚠️ Categories not found. Please check if the API is running.");
          } else {
            setError(`⚠️ Error ${error.response.status}: ${error.response.statusText}`);
          }
        } else if (error.request) {
          console.error("No response from the server:", error.request);
          setError("⚠️ No response from the server. Ensure the backend is running.");
        } else {
          console.error("Unexpected error:", error.message);
          setError("⚠️ An unexpected error occurred.");
        }
      });
  }, []);

  return (
    <div className="home-container">
      <div className="home-card">
        <h1 className="home-title">⚖️ Legal Research Assistant</h1>
        <p className="home-subtitle">Browse categories of legal books and resources.</p>

        {loading && <p className="home-loading">Fetching categories...</p>}
        {error && <p className="home-error">{error}</p>}

        {!loading && !error && (
          <div className="category-box">
            <ul className="home-list">
              {categories.map((category, index) => (
                <li 
                  key={index} 
                  className="home-list-item"
                  onClick={() => navigate(`/category?name=${encodeURIComponent(category)}`)}
                >
                  📜 {category}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

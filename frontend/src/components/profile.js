import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import axios from "axios";
import "./profile.css";

export default function Profile() {
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  // const userId = queryParams.get("user_id");
  const userId = localStorage.getItem("user_id");

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!userId) {
      setError("User ID is required.");
      setLoading(false);
      return;
    }

    axios
      .get(`http://127.0.0.1:5002/profile?user_id=${userId}`)
      .then((response) => {
        if (response.data.success) {
          setUser(response.data.user);
        } else {
          setError(response.data.error || "Failed to load profile.");
        }
      })
      .catch(() => {
        setError("❌ Error fetching profile. Please try again.");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [userId]);

  return (
    <div className="profile-container">
      {loading ? (
        <p className="loading">Loading profile...</p>
      ) : error ? (
        <p className="error">{error}</p>
      ) : (
        <div className="profile-card">
          <h2>👤 {user.name}</h2>
          <p><strong>Email:</strong> {user.email}</p>
          <p><strong>Category:</strong> {user.category || "N/A"}</p>
          <p><strong>Role:</strong> {user.role || "N/A"}</p>
        </div>
      )}
    </div>
  );
}

import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import axios from "axios";
import { FaBalanceScale } from "react-icons/fa"; // Scales of Justice icon
import "./Signup.css";

export default function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [category, setCategory] = useState("");
  const [role, setRole] = useState("");
  const [categories, setCategories] = useState([]);
  const [roles] = useState(["Admin", "User"]);
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    axios.get("http://127.0.0.1:5002/categories")
      .then(response => setCategories(response.data.categories || []))
      .catch(error => console.error("Error fetching categories:", error));
  }, []);

  const handleSignup = async (e) => {
    e.preventDefault();

    try {
      const response = await axios.post("http://127.0.0.1:5002/signup", {
        name,
        email,
        password,
        category,
        role,
      });

      setMessage(response.data.message);
      if (response.status === 201) {
        setTimeout(() => navigate("/login"), 2000);
      }
    } catch (error) {
      setMessage(error.response?.data?.message || "Signup failed.");
    }
  };

  return (
    <div className="signup-wrapper">
      <div className="signup-container">
        <h2 className="signup-title">
          <FaBalanceScale className="justice-icon" /> LawyerGPT Signup
        </h2>
        <form onSubmit={handleSignup}>
          <input 
            type="text" 
            placeholder="Full Name" 
            value={name} 
            onChange={(e) => setName(e.target.value)} 
            required 
          />
          <input 
            type="email" 
            placeholder="Email" 
            value={email} 
            onChange={(e) => setEmail(e.target.value)} 
            required 
          />
          <input 
            type="password" 
            placeholder="Password" 
            value={password} 
            onChange={(e) => setPassword(e.target.value)} 
            required 
          />

          <select value={category} onChange={(e) => setCategory(e.target.value)} required>
            <option value="">Select Specialization</option>
            {categories.map((cat, index) => (
              <option key={index} value={cat}>{cat}</option>
            ))}
          </select>

          <select value={role} onChange={(e) => setRole(e.target.value)} required>
            <option value="">Select Role</option>
            {roles.map((r, index) => (
              <option key={index} value={r}>{r}</option>
            ))}
          </select>

          <button type="submit">Signup</button>
        </form>
        
        {message && (
          <p className={message.includes("success") ? "success" : "error"}>
            {message}
          </p>
        )}

        {/* Added the "Already a member? Sign in" line */}
        <p className="signin-text">
          Already a member? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}

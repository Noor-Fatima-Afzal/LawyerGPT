import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Login.css";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();

    const response = await fetch("http://localhost:5002/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();

    if (response.status === 200) {
      setMessage("Login successful! Redirecting...");

      localStorage.setItem("user_id", data.user_id);
      localStorage.setItem("user_name", data.name);
      localStorage.setItem("category", data.category);
      localStorage.setItem("role", data.role);

      if (data.role === "Admin") {
        setTimeout(() => navigate("/Home"), 2000);
      } else {
        setTimeout(() => navigate(`/category?name=${encodeURIComponent(data.category)}`), 2000);
      }
    } else {
      setMessage(data.message);
    }
  };

  return (
    <div className="login-wrapper">
      <div className="login-container">
        <h2 className="login-title">
          <span className="justice-icon">⚖️</span> Login
        </h2>
        <form onSubmit={handleLogin}>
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
          <button type="submit">Login</button>
        </form>
        {message && <p className={`message ${message.includes("successful") ? "success" : "error"}`}>{message}</p>}

        <p className="register-text">Not a member?</p>
        <button className="register-button" onClick={() => navigate("/signup")}>
          Register Now
        </button>
      </div>
    </div>
  );
};

export default Login;

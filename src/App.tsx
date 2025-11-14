import React, { useState } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import godImg from "../public/glowing-tamil-god.png";
import "./index.css";
import { useEffect } from "react";

export default function App() {
  const [text, setText] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [savedUser, setSavedUser] = useState<{name:string; dob:string; phone:string}|null>(null);

  // form fields
  const [name, setName] = useState("");
  const [dob, setDob] = useState<Date | null>(null);
  const [phone, setPhone] = useState("");

  // ui
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [aiResponse, setAiResponse] = useState<string | null>(null);

  useEffect(() => {
  try {
    const raw = localStorage.getItem("murugan_user");
    if (raw) setSavedUser(JSON.parse(raw));
  } catch (e) { /* ignore */ }
}, []);
 const handleInitialSubmit = async () => {
  if (!text.trim()) { setMsg("Please enter some text"); return; }
  setMsg("");

  if (savedUser) {
    // we already have user details -> submit directly
    await submitWithUser(savedUser.name, savedUser.dob, savedUser.phone);
    return;
  }

  // otherwise show the modal to collect details
  setShowForm(true);
};

async function submitWithUser(nameVal:string, dobVal:string, phoneVal:string) {
  setLoading(true);
  setMsg("Sending...");
  try {
    const body = { name: nameVal, dob: dobVal, phone: phoneVal, prompt: text };
    const res = await fetch("/.netlify/functions/submit-query", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok) {
      setMsg("Server error: " + (json?.error || JSON.stringify(json)));
      return;
    }
    setAiResponse(json.response || "No response");
    setMsg("");
  } catch (err: any) {
    setMsg("Request failed: " + (err?.message || String(err)));
  } finally {
    setLoading(false);
  }
}
  const handleOk = async () => {
    if (!name.trim() || !dob || !phone.trim()) { setMsg("Please fill name, dob and phone"); return; }
    setMsg("");
    setLoading(true);

    try {
      const dobIso = dob.toISOString().slice(0, 10);
      const body = { name, dob: dobIso, phone, prompt: text };

      const res = await fetch("/.netlify/functions/submit-query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const json = await res.json();
      if (!res.ok) {
        setMsg("Server error: " + (json?.error || JSON.stringify(json)));
        setLoading(false);
        return;
      }

      setAiResponse(json.response || "No response");
      setMsg("Got response");

      const userObj = { name, dob: dobIso, phone };
localStorage.setItem("murugan_user", JSON.stringify(userObj));
setSavedUser(userObj);

      setShowForm(false);
    } catch (err: any) {
      setMsg("Request failed: " + (err?.message || String(err)));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-container">
      <div className="cloud" style={{ top: "40px", animationDelay: "0s" }} />
      <div className="cloud" style={{ top: "120px", animationDelay: "5s" }} />
      <div className="cloud" style={{ top: "220px", animationDelay: "1s" }} />

      <header className="hero">
        <img src={godImg} className="hero-img" alt="god" />
      </header>

      <div className="card">
        <label className="prompt-label"></label>
        <textarea
          className="prompt-input"
          placeholder="மனதில் என்ன குழப்பம், எண்ணிடம் சொல்..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="btn primary full" onClick={handleInitialSubmit} disabled={loading}>
          முருகா!
        </button>

        {aiResponse && (
          <div className="response" style={{ marginTop: 12 }}>
            <strong>பதில்</strong>
            <div style={{ whiteSpace: "pre-wrap", marginTop: 8 }}>{aiResponse}</div>
          </div>
        )}

        <div style={{ color: "#666", marginTop: 8 }}>{msg}</div>
      </div>

      {showForm && (
        <div className="modal-overlay">
          <div className="modal">
            <h3 className="modal-title">Enter your details</h3>

            <input className="modal-field" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />

            <div style={{ marginTop: 8 }}>
              <DatePicker
                selected={dob}
                onChange={(d) => setDob(d)}
                dateFormat="yyyy-MM-dd"
                placeholderText="Select DOB"
                showMonthDropdown
                showYearDropdown
                dropdownMode="select"
                className="modal-field"
                maxDate={new Date()}
                peekNextMonth
              />
            </div>

            <input className="modal-field" placeholder="Phone number (e.g. 9198...)" value={phone} onChange={(e) => setPhone(e.target.value)} />

            <div className="modal-actions">
              <button className="btn primary" onClick={handleOk} disabled={loading}>
                {loading ? "Working..." : "OK"}
              </button>
              <button className="btn ghost" onClick={() => { setShowForm(false); setMsg(""); }}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
     
    </div>
  );
}

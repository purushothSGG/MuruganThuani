import React, { useState } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";

export default function UserModal({
  onClose,
  onSendOtp,
}: {
  onClose: () => void;
  onSendOtp: (name: string, dobIso: string, phone: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [dob, setDob] = useState<Date | null>(null);
  const [phone, setPhone] = useState("");
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    if (!name || !dob || !phone) return alert("Please fill name, DOB and phone");
    setSending(true);
    await onSendOtp(name, dob.toISOString().slice(0,10), phone);
    setSending(false);
  };

  return (
    <div className="modal-overlay">
      <div className="modal">
        <h3 className="modal-title">Enter your details</h3>

        <input className="modal-field" placeholder="Full name" value={name} onChange={e=>setName(e.target.value)} />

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

        <input className="modal-field" placeholder="Phone number" value={phone} onChange={e=>setPhone(e.target.value)} />

        <div className="modal-actions">
          <button className="btn primary" onClick={handleSend} disabled={sending}>
            {sending ? "Sending..." : "Send OTP"}
          </button>
          <button className="btn ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

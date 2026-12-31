
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  CircleHelp,
  Clock3,
  FileImage,
  History,
  LayoutDashboard,
  LoaderCircle,
  LockKeyhole,
  Moon,
  ScanLine,
  Settings,
  ShieldCheck,
  Sun,
  Trash2,
  UploadCloud,
  X,
  XCircle,
} from "lucide-react";

import "./index.css";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  "https://qrguard-3.onrender.com/api/v1"
).replace(/\/+$/, "");

const HISTORY_KEY = "qrguard_scan_history";
const THEME_KEY = "qrguard_dark_mode";
const MAX_FILE_SIZE = 10 * 1024 * 1024;

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch {
    return [];
  }
}

function App() {
  const fileInputRef = useRef(null);

  const [activePage, setActivePage] = useState("dashboard");
  const [backendStatus, setBackendStatus] = useState("Checking...");
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [error, setError] = useState("");
  const [scanHistory, setScanHistory] = useState(loadHistory);
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem(THEME_KEY) === "true"
  );
  const [mobileMenu, setMobileMenu] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);

  // Check backend connection
  useEffect(() => {
    async function checkBackend() {
      try {
        const response = await fetch(`${API_BASE_URL}/health`);

        if (!response.ok) throw new Error("Backend unavailable");

        setBackendStatus("Connected");
      } catch {
        setBackendStatus("Offline");
      }
    }

    checkBackend();
    const interval = setInterval(checkBackend, 15000);

    return () => clearInterval(interval);
  }, []);

  // Save scan history
  useEffect(() => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(scanHistory));
  }, [scanHistory]);

  // Save dark mode preference
  useEffect(() => {
    localStorage.setItem(THEME_KEY, String(darkMode));
  }, [darkMode]);

  // Create and clean up image preview URL
  useEffect(() => {
    if (!selectedFile) {
      setPreview("");
      return;
    }

    const imageUrl = URL.createObjectURL(selectedFile);
    setPreview(imageUrl);

    return () => URL.revokeObjectURL(imageUrl);
  }, [selectedFile]);

  function navigate(page) {
    setActivePage(page);
    setMobileMenu(false);
    setError("");
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];

    setError("");
    setScanResult(null);

    if (!file) return;

    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setError("Please select a PNG or JPEG image.");
      setSelectedFile(null);
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Image size must be less than 10 MB.");
      setSelectedFile(null);
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
  }

  async function scanQRCode() {
    if (!selectedFile) {
      setError("Please upload a QR code image first.");
      return;
    }

    setLoading(true);
    setError("");
    setScanResult(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch(`${API_BASE_URL}/scan`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Unable to scan this QR code."
        );
      }

      setScanResult(data);

      const newRecord = {
        id: crypto.randomUUID(),
        content: data.decoded_content,
        contentType: data.content_type,
        aiAnalysis: data.ai_analysis || "",
        fileName: selectedFile.name,
        scannedAt: new Date().toISOString(),
      };

      setScanHistory((previous) => [newRecord, ...previous].slice(0, 50));
    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Cannot connect to the backend. Make sure FastAPI is running."
          : err.message
      );
    } finally {
      setLoading(false);
    }
  }

  function resetScanner() {
    setSelectedFile(null);
    setScanResult(null);
    setError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function clearHistory() {
    const confirmed = window.confirm(
      "Are you sure you want to delete all scan history?"
    );

    if (confirmed) {
      setScanHistory([]);
    }
  }

  const navigation = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "scanner", label: "QR Scanner", icon: ScanLine },
    { id: "history", label: "Scan History", icon: History },
    { id: "settings", label: "Settings", icon: Settings },
    { id: "help", label: "Help & Support", icon: CircleHelp },
  ];

  return (
    <div className={`app-shell ${darkMode ? "dark-mode" : ""}`}>
      {mobileMenu && (
        <button
          className="mobile-overlay"
          aria-label="Close menu"
          onClick={() => setMobileMenu(false)}
        />
      )}

      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">
            <ShieldCheck size={25} />
          </div>

          <div>
            <h1>QRGuard</h1>
            <span>QR SECURITY PLATFORM</span>
          </div>

          <button
            className="mobile-close"
            onClick={() => setMobileMenu(false)}
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        <div className="sidebar-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={`nav-item ${
                  activePage === item.id ? "active" : ""
                }`}
                onClick={() => navigate(item.id)}
              >
                <Icon size={19} />
                <span>{item.label}</span>

                {item.id === "history" && scanHistory.length > 0 && (
                  <span className="nav-count">{scanHistory.length}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-status">
            <span
              className={`status-dot ${
                backendStatus === "Connected" ? "online" : "offline"
              }`}
            />

            <div>
              <strong>API Status</strong>
              <span>{backendStatus}</span>
            </div>
          </div>

          <div className="sidebar-footer">
            <ShieldCheck size={15} />
            QRGuard v0.1.0
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu-button"
              onClick={() => setMobileMenu(true)}
              aria-label="Open menu"
            >
              <LayoutDashboard size={21} />
            </button>

            <div>
              <span className="breadcrumb">Workspace /</span>
              <strong>
                {navigation.find((item) => item.id === activePage)?.label}
              </strong>
            </div>
          </div>

          <div className="topbar-right">
            <span className="system-label">
              <Activity size={15} />
              System operational
            </span>

            <button
              className="theme-button"
              onClick={() => setDarkMode(!darkMode)}
              title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun size={19} /> : <Moon size={19} />}
            </button>
          </div>
        </header>

        <div className="page-container">
          {activePage === "dashboard" && (
            <Dashboard
              backendStatus={backendStatus}
              scanHistory={scanHistory}
              navigate={navigate}
            />
          )}

          {activePage === "scanner" && (
            <ScannerPage
              fileInputRef={fileInputRef}
              selectedFile={selectedFile}
              preview={preview}
              loading={loading}
              scanResult={scanResult}
              error={error}
              handleFileChange={handleFileChange}
              scanQRCode={scanQRCode}
              resetScanner={resetScanner}
            />
          )}

          {activePage === "history" && (
            <HistoryPage
              scanHistory={scanHistory}
              clearHistory={clearHistory}
            />
          )}

          {activePage === "settings" && (
            <SettingsPage
              darkMode={darkMode}
              setDarkMode={setDarkMode}
              backendStatus={backendStatus}
              historyCount={scanHistory.length}
              clearHistory={clearHistory}
            />
          )}

          {activePage === "help" && (
            <HelpPage openFaq={openFaq} setOpenFaq={setOpenFaq} />
          )}
        </div>
      </main>
    </div>
  );
}

// DASHBOARD
function Dashboard({ backendStatus, scanHistory, navigate }) {
  const latestScan = scanHistory[0];

  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">OVERVIEW</span>
          <h2>Security Dashboard</h2>
          <p>Monitor your QR scanning activity and system connection.</p>
        </div>

        <button className="primary-button" onClick={() => navigate("scanner")}>
          <ScanLine size={17} />
          Scan QR Code
        </button>
      </section>

      <section className="stats-grid">
        <StatCard
          icon={ScanLine}
          label="Total Scans"
          value={scanHistory.length}
          description="Saved in this browser"
        />

        <StatCard
          icon={Activity}
          label="API Connection"
          value={backendStatus}
          description="FastAPI backend status"
          status={backendStatus === "Connected"}
        />

        <StatCard
          icon={History}
          label="Recent Activity"
          value={latestScan ? "Available" : "No activity"}
          description="Latest QR scan"
        />
      </section>

      <section className="dashboard-grid">
        <div className="panel scanner-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">QR ANALYSIS</span>
              <h3>QR Code Scanner</h3>
            </div>

            <div className="panel-icon">
              <ScanLine size={21} />
            </div>
          </div>

          <div className="scanner-empty">
            <div className="scanner-illustration">
              <UploadCloud size={35} />
            </div>

            <h4>Ready to inspect a QR code?</h4>

            <p>
              Upload a QR code image and QRGuard will decode its contents.
            </p>

            <button
              className="primary-button"
              onClick={() => navigate("scanner")}
            >
              Open Scanner <ArrowUpRight size={16} />
            </button>
          </div>
        </div>

        <div className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">ACTIVITY</span>
              <h3>Recent Scans</h3>
            </div>

            <button
              className="text-button"
              onClick={() => navigate("history")}
            >
              View all <ArrowUpRight size={15} />
            </button>
          </div>

          {scanHistory.length === 0 ? (
            <div className="empty-state">
              <History size={30} />
              <p>No scans yet</p>
              <span>Your recent activity will appear here.</span>
            </div>
          ) : (
            <div className="recent-list">
              {scanHistory.slice(0, 5).map((record) => (
                <div className="recent-item" key={record.id}>
                  <div className="recent-icon">
                    <FileImage size={18} />
                  </div>

                  <div className="recent-details">
                    <strong>{record.fileName}</strong>
                    <span>{new Date(record.scannedAt).toLocaleString()}</span>
                  </div>

                  <span className="type-label">{record.contentType}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

<div className="notice">
  <LockKeyhole size={19} />

  <div>
    <strong>Security reminder</strong>
    <p>
      QRGuard checks URLs against Google's Web Risk threat
      intelligence and uses Gemini to provide a preliminary
      AI assessment. No known threats detected does not
      guarantee that a destination is safe. Threat databases
      may not identify every malicious website. Always verify
      links before sharing personal information or making payments.
    </p>
  </div>
</div>

    </>
  );
}

// STAT CARD
function StatCard({ icon: Icon, label, value, description, status }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <div className="stat-icon">
          <Icon size={19} />
        </div>
      </div>

      <h3>{value}</h3>

      <p>
        {status !== undefined && (
          <span className={`status-dot ${status ? "online" : "offline"}`} />
        )}
        {description}
      </p>
    </div>
  );
}

// SCANNER PAGE
function ScannerPage({
  fileInputRef,
  selectedFile,
  preview,
  loading,
  scanResult,
  error,
  handleFileChange,
  scanQRCode,
  resetScanner,
}) {
  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">QR INSPECTION</span>
          <h2>QR Code Scanner</h2>
          <p>Upload a QR image to decode its contents and receive a preliminary AI assessment.</p>
        </div>
      </section>

      <div className="scanner-layout">
        <section className="panel upload-panel">
          <div className="panel-heading">
            <div>
              <h3>Upload QR Code</h3>
              <p>Select a QR code image from your device.</p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg"
            onChange={handleFileChange}
            hidden
          />

          {!selectedFile ? (
            <button
              className="upload-zone"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="upload-icon">
                <UploadCloud size={34} />
              </div>

              <strong>Click to upload your QR image</strong>
              <span>PNG or JPEG · Maximum 10 MB</span>

              <span className="browse-label">Browse files</span>
            </button>
          ) : (
            <div className="preview-container">
              <img src={preview} alt="Selected QR code preview" />

              <div className="file-information">
                <FileImage size={18} />

                <div>
                  <strong>{selectedFile.name}</strong>
                  <span>
                    {(selectedFile.size / 1024).toFixed(1)} KB
                  </span>
                </div>

                <button
                  className="icon-button"
                  onClick={resetScanner}
                  aria-label="Remove image"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="error-message">
              <XCircle size={18} />
              {error}
            </div>
          )}

          <div className="scanner-actions">
            <button
              className="secondary-button"
              onClick={resetScanner}
              disabled={!selectedFile || loading}
            >
              Reset
            </button>

            <button
              className="primary-button"
              onClick={scanQRCode}
              disabled={!selectedFile || loading}
            >
              {loading ? (
                <>
                  <LoaderCircle className="spin" size={18} />
                  Scanning...
                </>
              ) : (
                <>
                  <ScanLine size={18} />
                  Analyze QR Code
                </>
              )}
            </button>
          </div>
        </section>

        <section className="panel result-panel">
          <div className="panel-heading">
            <div>
              <h3>Scan Result</h3>
              <p>Decoded QR information will appear here.</p>
            </div>
          </div>

          {!scanResult ? (
            <div className="result-empty">
              <div className="result-empty-icon">
                <ShieldCheck size={32} />
              </div>

              <strong>Waiting for scan</strong>
              <span>Upload an image to see the decoded content.</span>
            </div>
          ) : (
            <div className="result-content">
              <div className="result-success">
                <CheckCircle2 size={20} />
                <div>
                  <strong>QR code decoded</strong>
                  <span>{scanResult.message}</span>
                </div>
              </div>

              <div className="result-field">
                <label>CONTENT TYPE</label>
                <span className="type-label">
                  {scanResult.content_type}
                </span>
              </div>

              <div className="result-field">
                <label>DECODED CONTENT</label>
                <div className="decoded-content">
                  {scanResult.decoded_content}
                </div>
              </div>

              <div className="result-field">
                <label>AI SECURITY ANALYSIS</label>
                <div
                  className="decoded-content ai-analysis-text"
                  style={{
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                    lineHeight: 1.7,
                    fontFamily: "inherit",
                  }}
                >
                  {scanResult.ai_analysis ||
                    "AI analysis was not returned for this scan."}
                </div>
              </div>

              <div className="security-warning">
                <LockKeyhole size={18} />
                <div>
                  <strong>AI assessment is not a security guarantee</strong>
                  <p>
                    Gemini analyzes the decoded text but does not visit the
                    destination or check live threat-intelligence databases.
                    Do not treat this assessment as proof that a website is safe.
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

// HISTORY PAGE
function HistoryPage({ scanHistory, clearHistory }) {
  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">RECORDS</span>
          <h2>Scan History</h2>
          <p>Review QR codes successfully decoded in this browser.</p>
        </div>

        <button
          className="danger-button"
          onClick={clearHistory}
          disabled={scanHistory.length === 0}
        >
          <Trash2 size={17} />
          Clear History
        </button>
      </section>

      <section className="panel history-panel">
        {scanHistory.length === 0 ? (
          <div className="empty-state large">
            <History size={38} />
            <h3>No scan history</h3>
            <p>Your successful scans will be listed here.</p>
          </div>
        ) : (
          <div className="history-list">
            {scanHistory.map((record) => (
              <div className="history-item" key={record.id}>
                <div className="recent-icon">
                  <FileImage size={20} />
                </div>

                <div className="history-main">
                  <strong>{record.fileName}</strong>
                  <p>{record.content}</p>
                  <span>
                    <Clock3 size={13} />
                    {new Date(record.scannedAt).toLocaleString()}
                  </span>
                </div>

                <span className="type-label">{record.contentType}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="small-note">
        Scan history is stored locally in your browser. It is not stored in a
        backend database.
      </p>
    </>
  );
}

// SETTINGS PAGE
function SettingsPage({
  darkMode,
  setDarkMode,
  backendStatus,
  historyCount,
  clearHistory,
}) {
  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">PREFERENCES</span>
          <h2>Settings</h2>
          <p>Manage your QRGuard interface and local preferences.</p>
        </div>
      </section>

      <section className="panel settings-panel">
        <div className="settings-heading">
          <Sun size={20} />
          <div>
            <h3>Appearance</h3>
            <p>Customize how QRGuard looks.</p>
          </div>
        </div>

        <div className="settings-row">
          <div>
            <strong>Dark mode</strong>
            <p>Use a darker interface across the application.</p>
          </div>

          <button
            className={`toggle-button ${darkMode ? "enabled" : ""}`}
            onClick={() => setDarkMode(!darkMode)}
            aria-label="Toggle dark mode"
            aria-pressed={darkMode}
          >
            <span />
          </button>
        </div>
      </section>

      <section className="panel settings-panel">
        <div className="settings-heading">
          <Activity size={20} />
          <div>
            <h3>System information</h3>
            <p>Current application connection details.</p>
          </div>
        </div>

        <div className="settings-row">
          <div>
            <strong>Backend API</strong>
            <p>FastAPI service connection.</p>
          </div>

          <span
            className={`connection-label ${
              backendStatus === "Connected" ? "connected" : "disconnected"
            }`}
          >
            {backendStatus}
          </span>
        </div>

        <div className="settings-row">
          <div>
            <strong>Application version</strong>
            <p>Current QRGuard version.</p>
          </div>

          <span className="settings-value">0.1.0</span>
        </div>

        <div className="settings-row">
          <div>
            <strong>Saved scan records</strong>
            <p>Records stored in this browser.</p>
          </div>

          <span className="settings-value">{historyCount}</span>
        </div>
      </section>

      <section className="panel settings-panel">
        <div className="settings-heading danger-heading">
          <Trash2 size={20} />
          <div>
            <h3>Data management</h3>
            <p>Manage your locally stored scan history.</p>
          </div>
        </div>

        <div className="settings-row">
          <div>
            <strong>Clear scan history</strong>
            <p>Permanently delete all saved scan records from this browser.</p>
          </div>

          <button
            className="danger-button"
            onClick={clearHistory}
            disabled={historyCount === 0}
          >
            Clear data
          </button>
        </div>
      </section>
    </>
  );
}

// HELP PAGE
function HelpPage({ openFaq, setOpenFaq }) {
  const faqs = [
    {
      question: "What does QRGuard currently do?",
      answer:
        "QRGuard accepts a PNG or JPEG image, detects its QR code, and extracts the encoded content using the backend scanner.",
    },
    {
      question: "Does QRGuard detect malicious QR codes?",
      answer:
        "QRGuard uses Gemini to provide a preliminary text-based assessment of decoded QR content. It does not visit the destination, verify website safety, or check live URL reputation, malware indicators, phishing databases, or other threat intelligence.",
    },
    {
      question: "Which image formats are supported?",
      answer:
        "The current scanner accepts PNG and JPEG images with a maximum upload size of 10 MB.",
    },
    {
      question: "Where is my scan history stored?",
      answer:
        "Successful scan records are stored in your browser's local storage. They are not currently saved to a backend database.",
    },
    {
      question: "Why is my backend showing offline?",
      answer:
        "Make sure your FastAPI server is running and that the health endpoint is available at http://127.0.0.1:8000/api/v1/health.",
    },
  ];

  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">SUPPORT CENTRE</span>
          <h2>Help & Support</h2>
          <p>Learn how to use QRGuard and understand its current features.</p>
        </div>
      </section>

      <section className="help-welcome">
        <div className="help-welcome-icon">
          <ShieldCheck size={38} />
        </div>

        <h3>Welcome to QRGuard</h3>

        <p>
          Your workspace for QR code inspection. Find answers to common
          questions below.
        </p>
      </section>

      <section className="panel faq-panel">
        <div className="panel-heading">
          <div>
            <h3>Frequently asked questions</h3>
            <p>Helpful information about the application.</p>
          </div>
        </div>

        {faqs.map((faq, index) => (
          <div className="faq-item" key={faq.question}>
            <button
              className="faq-question"
              onClick={() =>
                setOpenFaq(openFaq === index ? -1 : index)
              }
            >
              {faq.question}
              <span>{openFaq === index ? "−" : "+"}</span>
            </button>

            {openFaq === index && (
              <p className="faq-answer">{faq.answer}</p>
            )}
          </div>
        ))}
      </section>

      <div className="notice">
        <CircleHelp size={20} />

        <div>
          <strong>Need technical assistance?</strong>
          <p>
            Check the FastAPI documentation at http://127.0.0.1:8000/docs
            while your backend is running.
          </p>
        </div>
      </div>
    </>
  );
}

export default App;

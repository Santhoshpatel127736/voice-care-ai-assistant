
import { useRef, useState, useEffect } from "react";
import "./App.css";

// Remove Markdown formatting so the reply looks and sounds natural.
function cleanReplyText(text) {
  return String(text || "")
    .replace(/\\([*#_`~])/g, "$1")
    .replace(/```[\w-]*\s*/g, "")
    .replace(/```/g, "")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\*\*(.*?)\*\*/gs, "$1")
    .replace(/__(.*?)__/gs, "$1")
    .replace(/\*(.*?)\*/gs, "$1")
    .replace(/_(.*?)_/gs, "$1")
    .replace(/~~(.*?)~~/gs, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "$1")
    .replace(/^\s*[-+*]\s+/gm, "")
    .replace(/^\s*\d+[.)]\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*\|.*\|\s*$/gm, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Read API responses safely.
async function getResponseData(response, fallbackMessage) {
  let data = {};

  try {
    data = await response.json();
  } catch {
    throw new Error(fallbackMessage);
  }

  if (!response.ok) {
    throw new Error(
      data.detail || data.message || fallbackMessage
    );
  }

  return data;
}

function App() {
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [aiReply, setAiReply] = useState("");
  const [status, setStatus] = useState("Ready to talk");
  const [error, setError] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);

  // Clean up microphone and speech when the component closes.
  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }

      streamRef.current?.getTracks().forEach((track) => {
        track.stop();
      });

      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // TEXT-TO-SPEECH
  function speakReply(text) {
    const cleanText = cleanReplyText(text);

    if (!cleanText) {
      return;
    }

    if (!("speechSynthesis" in window)) {
      setError("Speech is not supported in this browser.");
      return;
    }

    // Stop any previous voice response.
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(
      cleanText.replace(/\n+/g, ". ")
    );

    // Prefer Indian English when available.
    const voices = window.speechSynthesis.getVoices();

    const selectedVoice =
      voices.find((voice) => voice.lang === "en-IN") ||
      voices.find((voice) => voice.lang.startsWith("en-IN")) ||
      voices.find((voice) => voice.lang.startsWith("en"));

    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }

    utterance.lang = "en-IN";
    utterance.rate = 1;
    utterance.pitch = 1;

    utterance.onstart = () => {
      setIsSpeaking(true);
      setStatus("VoiceCare is speaking...");
    };

    utterance.onend = () => {
      setIsSpeaking(false);
      setStatus("Conversation complete");
    };

    utterance.onerror = (event) => {
      setIsSpeaking(false);

      if (
        event.error !== "canceled" &&
        event.error !== "interrupted"
      ) {
        setError("Unable to play the voice response.");
      }

      setStatus("Conversation complete");
    };

    window.speechSynthesis.speak(utterance);
  }

  // STOP TEXT-TO-SPEECH
  function stopSpeaking() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    setIsSpeaking(false);
    setStatus("Conversation complete");
  }

  // START MICROPHONE RECORDING
  async function startRecording() {
    try {
      setError("");
      setTranscript("");
      setAiReply("");

      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }

      setIsSpeaking(false);

      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          "Microphone access requires HTTPS or localhost."
        );
      }

      if (!window.MediaRecorder) {
        throw new Error(
          "Audio recording is not supported in this browser."
        );
      }

      setStatus("Requesting microphone access...");

      const stream =
        await navigator.mediaDevices.getUserMedia({
          audio: true,
        });

      streamRef.current = stream;
      chunksRef.current = [];

      // Select a recording format supported by the browser.
      const supportedMimeTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
      ];

      const mimeType = supportedMimeTypes.find((type) =>
        MediaRecorder.isTypeSupported(type)
      );

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        setError("An error occurred while recording audio.");
        setStatus("Recording failed");
      };

      recorder.onstop = async () => {
        setIsListening(false);
        setIsProcessing(true);
        setStatus("Understanding your voice...");

        const audioBlob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });

        const extension = recorder.mimeType?.includes("mp4")
          ? "mp4"
          : "webm";

        const formData = new FormData();

        formData.append(
          "file",
          audioBlob,
          `recording.${extension}`
        );

        try {
          // STEP 1: SPEECH-TO-TEXT
          const transcriptionResponse = await fetch(
            "http://127.0.0.1:8000/api/transcribe",
            {
              method: "POST",
              body: formData,
            }
          );

          const transcriptionData = await getResponseData(
            transcriptionResponse,
            "Transcription failed. Please try again."
          );

          const recognizedText = (
            transcriptionData.text || ""
          ).trim();

          if (!recognizedText) {
            setTranscript(
              "No speech detected. Please try again."
            );
            setStatus("Ready to talk");
            return;
          }

          setTranscript(recognizedText);

          // STEP 2: SEND MESSAGE TO GROQ AI
          setStatus("Getting AI response...");

          const chatResponse = await fetch(
            "http://127.0.0.1:8000/api/chat",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                message: recognizedText,
              }),
            }
          );

          const chatData = await getResponseData(
            chatResponse,
            "Unable to get an AI response."
          );

          const reply =
            chatData.reply ||
            "I couldn't generate a response.";

          setAiReply(reply);
          setStatus("Conversation complete");

          // STEP 3: AUTOMATICALLY SPEAK AI RESPONSE
          speakReply(reply);
        } catch (err) {
          setError(
            err.message ||
              "Something went wrong. Please try again."
          );
          setStatus("Something went wrong");
        } finally {
          stream.getTracks().forEach((track) => {
            track.stop();
          });

          streamRef.current = null;
          setIsProcessing(false);
        }
      };

      recorder.start();

      setIsListening(true);
      setStatus("Listening... Speak now");
    } catch (err) {
      setError(
        err.name === "NotAllowedError"
          ? "Please allow microphone access in your browser."
          : err.message
      );

      setStatus("Microphone unavailable");

      streamRef.current?.getTracks().forEach((track) => {
        track.stop();
      });

      streamRef.current = null;
      setIsListening(false);
    }
  }

  // STOP MICROPHONE RECORDING
  function stopRecording() {
    const recorder = mediaRecorderRef.current;

    if (recorder && recorder.state === "recording") {
      recorder.stop();
    }
  }

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <div className="brand-icon">✚</div>

          <div>
            <h2>VoiceCare</h2>
            <span>AI Healthcare Assistant</span>
          </div>
        </div>

        <div className="online-status">
          <span className="status-dot"></span>
          System Online
        </div>
      </header>

      <main className="main">
        <section className="welcome">
          <span className="tag">
            YOUR PERSONAL HEALTHCARE COMPANION
          </span>

          <h1>
            Healthcare conversations,
            <br />
            <span>made simpler.</span>
          </h1>

          <p>
            Talk naturally with VoiceCare. Get assistance with
            appointments and general healthcare questions.
          </p>
        </section>

        <section className="voice-card">
          <div
            className={`wave ${isListening ? "active" : ""}`}
            aria-hidden="true"
          >
            {[...Array(5)].map((_, i) => (
              <span key={i}></span>
            ))}
          </div>

          <h2>Talk to VoiceCare</h2>

          <p className="voice-status" aria-live="polite">
            {status}
          </p>

          <button
            type="button"
            className={`mic-button ${
              isListening ? "recording" : ""
            }`}
            onClick={
              isListening ? stopRecording : startRecording
            }
            disabled={isProcessing}
            aria-label={
              isListening
                ? "Stop microphone recording"
                : "Start microphone recording"
            }
          >
            {isProcessing
              ? "Processing..."
              : isListening
                ? "Stop Recording"
                : "🎙 Start Talking"}
          </button>

          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}

          {transcript && (
            <div className="transcript">
              <div className="transcript-heading">
                <span>YOUR MESSAGE</span>
                <span className="completed">
                  ✓ Transcribed
                </span>
              </div>

              <p>{transcript}</p>
            </div>
          )}

          {aiReply && (
            <div className="ai-reply">
              <div className="transcript-heading">
                <span>VOICECARE AI</span>
                <span className="completed">
                  ✓ Response received
                </span>
              </div>

              <p>{cleanReplyText(aiReply)}</p>

              <div className="speech-controls">
                <button
                  type="button"
                  className="speak-button"
                  onClick={() => speakReply(aiReply)}
                  disabled={isSpeaking}
                >
                  🔊{" "}
                  {isSpeaking ? "Speaking..." : "Play Voice"}
                </button>

                {isSpeaking && (
                  <button
                    type="button"
                    className="stop-speech-button"
                    onClick={stopSpeaking}
                  >
                    ⏹ Stop Voice
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="privacy-note">
            <span>🔒</span>
            Your conversation is processed by the application.
          </div>

          <p className="notice">
            VoiceCare provides administrative assistance, not
            medical diagnosis or treatment.
          </p>
        </section>

        <section className="features">
          <div className="section-heading">
            <span className="tag">FEATURES</span>
            <h2>How I can help you</h2>
          </div>

          <div className="feature-grid">
            <div className="feature">
              <div className="feature-icon">📅</div>
              <h3>Appointments</h3>
              <p>
                Check appointment schedules and booking details.
              </p>
            </div>

            <div className="feature">
              <div className="feature-icon">💬</div>
              <h3>Healthcare FAQs</h3>
              <p>
                Get answers to general healthcare questions.
              </p>
            </div>

            <div className="feature">
              <div className="feature-icon">🎤</div>
              <h3>Voice Assistance</h3>
              <p>
                Speak naturally instead of typing messages.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer>
        VoiceCare AI · Built with React, FastAPI and Faster-Whisper
      </footer>
    </div>
  );
}

export default App;

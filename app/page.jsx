"use client";

import { useCallback, useEffect, useRef, useState } from "react";

function Icon({ name, className = "" }) {
  return <span aria-hidden="true" className={"icon icon-" + name + " " + className} />;
}

function encodePhoto(source, x, y, width, height, mirror = false) {
  const scale = Math.min(1, 1024 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d", { alpha: false });
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  if (mirror) {
    context.translate(canvas.width, 0);
    context.scale(-1, 1);
  }
  context.drawImage(source, x, y, width, height, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

function capturePhoto(video, mirror) {
  const { clientWidth, clientHeight, videoWidth, videoHeight } = video;
  const cover = Math.max(clientWidth / videoWidth, clientHeight / videoHeight);
  const width = clientWidth / cover;
  const height = clientHeight / cover;

  // Capture the same centered crop shown in the viewfinder.
  return encodePhoto(video, (videoWidth - width) / 2, (videoHeight - height) / 2, width, height, mirror);
}

async function galleryPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return encodePhoto(image, 0, 0, image.naturalWidth, image.naturalHeight);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function CameraScreen({ onRating }) {
  const videoRef = useRef(null);
  const fileRef = useRef(null);
  const submitting = useRef(false);
  const countdownTimer = useRef(null);
  const [facing, setFacing] = useState("user");
  const [mirror, setMirror] = useState(true);
  const [camera, setCamera] = useState("starting");
  const [cameraMessage, setCameraMessage] = useState("");
  const [canFlip, setCanFlip] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState("");
  const [error, setError] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const countingDown = secondsLeft > 0;
  const capturePending = loading || countingDown;

  const cancelCountdown = useCallback(() => {
    window.clearInterval(countdownTimer.current);
    countdownTimer.current = null;
    setSecondsLeft(0);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    let stream;
    let disposed = false;

    function unavailable(message) {
      cancelCountdown();
      setCamera("unavailable");
      setCameraMessage(message);
      setCanFlip(false);
    }

    async function startCamera() {
      const media = navigator.mediaDevices;
      if (!media?.getUserMedia) {
        unavailable("Camera unavailable");
        return;
      }

      try {
        stream = await media.getUserMedia({ audio: false, video: { facingMode: { ideal: facing } } });
        if (disposed) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        const [track] = stream.getVideoTracks();
        setMirror((track.getSettings().facingMode || facing) === "user");
        track.addEventListener("ended", () => {
          if (!disposed) unavailable("Camera disconnected");
        });
        video.srcObject = stream;
        await video.play();
        if (disposed) return;
        setCamera("live");

        const devices = await media.enumerateDevices().catch(() => []);
        if (!disposed && track.readyState === "live") {
          setCanFlip(devices.filter((device) => device.kind === "videoinput").length > 1);
        }
      } catch (cause) {
        if (disposed) return;
        stream?.getTracks().forEach((track) => track.stop());
        unavailable(cause?.name === "NotAllowedError" ? "Camera access is off" : "Camera unavailable");
      }
    }

    startCamera();
    return () => {
      disposed = true;
      window.clearInterval(countdownTimer.current);
      countdownTimer.current = null;
      stream?.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
    };
  }, [facing, cancelCountdown]);

  function flipCamera() {
    setCamera("starting");
    setCanFlip(false);
    setFacing(facing === "user" ? "environment" : "user");
  }

  async function ratePhoto(getPhoto) {
    if (submitting.current || countdownTimer.current !== null) return;
    submitting.current = true;
    setLoading(true);
    setError("");

    let photo;
    try {
      photo = await getPhoto();
      setPendingPhoto(photo);
    } catch {
      setError("Couldn’t read that photo. Try another one.");
    }

    if (photo) {
      try {
        const response = await fetch("/api/rate", {
          method: "POST",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: photo.split(",", 2)[1] }),
        });
        const rating = await response.json();
        if (response.ok) {
          onRating({ ...rating, photo });
          return;
        }
        setError(rating.error || "That rating didn’t go through. Try again.");
      } catch {
        setError("Couldn’t reach FitCheck. Check your connection and try again.");
      }
    }

    setPendingPhoto("");
    setLoading(false);
    submitting.current = false;
  }

  function startCountdown() {
    if (countdownTimer.current !== null || submitting.current || camera !== "live") return;

    let remaining = 5;
    setError("");
    setSecondsLeft(remaining);
    countdownTimer.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        setSecondsLeft(remaining);
        return;
      }

      cancelCountdown();
      ratePhoto(() => capturePhoto(videoRef.current, mirror));
    }, 1000);
  }

  function selectFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) ratePhoto(() => galleryPhoto(file));
  }

  return (
    <section className="camera-screen flex min-h-0 flex-1 flex-col" aria-label="Outfit camera" aria-busy={loading}>
      <div className="viewfinder relative isolate min-h-0 flex-1">
        <video
          ref={videoRef}
          muted
          playsInline
          aria-label="Live camera preview"
          className={"camera-video " + (camera === "live" ? "is-live " : "") + (mirror ? "mirrored" : "")}
        />
        {pendingPhoto && (
          <div className="pending-photo absolute inset-0">
            {/* This in-memory JPEG is already resized and compressed. */}
            <img src={pendingPhoto} alt="" className="h-full w-full object-cover" />
          </div>
        )}
        <div className="viewfinder-corners" aria-hidden="true"><i /><i /><i /><i /></div>

        {!loading && (
          <>
            {camera !== "live" && (
              <div className="camera-status" role="status">
                <p className="status-title">{camera === "starting" ? "Starting camera…" : cameraMessage}</p>
                {camera === "unavailable" && <p>Upload an outfit photo from your gallery.</p>}
              </div>
            )}
            <p className="framing-hint">Keep faces and identifying details out of the photo.</p>
          </>
        )}
        {error && <p className="camera-error" role="alert">{error}</p>}
        {countingDown && (
          <div className="loading-overlay absolute inset-0 grid place-items-center">
            <div className="loading-label flex flex-col items-center">
              <p className="text-7xl leading-none sm:text-8xl" role="status">
                <span className="sr-only">Capturing in </span>{secondsLeft}
              </p>
              <button type="button" className="metal-button min-h-11 rounded-xl px-5 text-sm text-stone-900" onClick={cancelCountdown}>
                Cancel
              </button>
            </div>
          </div>
        )}
        {loading && (
          <div className="loading-overlay absolute inset-0 grid place-items-center" role="status">
            <div className="loading-label flex flex-col items-center">
              <span className="loader" aria-hidden="true" />
              reading your drip…
            </div>
          </div>
        )}
      </div>

      <div className="camera-controls grid items-center">
        <input ref={fileRef} type="file" accept="image/*" hidden disabled={capturePending} onChange={selectFile} />
        <button
          type="button"
          className="metal-button side-button"
          aria-label="Upload from gallery"
          disabled={capturePending}
          onClick={() => fileRef.current?.click()}
        >
          <Icon name="gallery" />
          <span>Gallery</span>
        </button>

        <div className="shutter-wrap">
          <span className={"camera-lamp " + (camera === "live" ? "lamp-on" : "")} aria-hidden="true" />
          <button
            type="button"
            className="shutter"
            aria-label="Capture"
            disabled={capturePending || camera !== "live"}
            onClick={startCountdown}
          >
            <span className="shutter-face"><Icon name="capture" /></span>
          </button>
        </div>

        <button
          type="button"
          className="metal-button side-button"
          aria-label="Flip camera"
          disabled={capturePending || !canFlip}
          onClick={flipCamera}
        >
          <Icon name="flip" />
          <span>Flip</span>
        </button>
      </div>
    </section>
  );
}

function ResultScreen({ rating, onReset }) {
  const cardRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true });
  }, []);

  async function saveCard() {
    const card = cardRef.current;
    setSaving(true);
    setError("");
    try {
      const { toPng } = await import("html-to-image");
      await document.fonts.ready;
      const png = await toPng(card, { pixelRatio: 1080 / card.offsetWidth });
      if (!png.startsWith("data:image/png")) throw new Error("PNG export failed");
      const link = document.createElement("a");
      link.href = png;
      link.download = "FitCheck.png";
      document.body.append(link);
      link.click();
      link.remove();
    } catch {
      setError("Couldn’t save the card. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="result-screen flex min-h-0 flex-1 flex-col" aria-label="Outfit result">
      <article ref={cardRef} tabIndex={-1} className="result-card" aria-label="FitCheck score card">
        <div className="result-photo relative isolate">
          <img src={rating.photo} alt="Your rated outfit" className="h-full w-full object-contain" />
          <span className="photo-sparkles" aria-hidden="true"><i /><i /></span>
        </div>
        <div className="score-display relative grid place-items-center">
          <p aria-label={rating.score + " out of 10"}>{rating.score}<span>/</span>10</p>
          <span className="score-sparkles" aria-hidden="true"><i /><i /><i /></span>
        </div>
        <p className="rating-line grid place-items-center">{rating.line}</p>
        <p className="watermark">FitCheck</p>
      </article>

      <div className="result-controls grid grid-cols-2">
        <button type="button" className="metal-button result-button" disabled={saving} onClick={onReset}>
          <Icon name="flip" /> <span>Try again</span>
        </button>
        <button type="button" className="metal-button result-button save-button" disabled={saving} onClick={saveCard}>
          <Icon name="download" /> <span>{saving ? "Saving…" : "Save card"}</span>
        </button>
      </div>
      {error && <p className="save-error text-center" role="alert">{error}</p>}
    </section>
  );
}

export default function FitCheck() {
  const [rating, setRating] = useState(null);

  return (
    <main className="stage grid w-full place-items-center">
      <div className={"device relative flex w-full flex-col " + (rating ? "device-result" : "device-camera")}>
        <header className="brand-plate flex shrink-0 items-center">
          <Icon name="hanger" />
          <h1>FitCheck</h1>
        </header>
        {rating ? <ResultScreen rating={rating} onReset={() => setRating(null)} /> : <CameraScreen onRating={setRating} />}
        <div className="device-foot relative shrink-0" aria-hidden="true"><i /><i /><span /></div>
      </div>
    </main>
  );
}

"use client";

import { useEffect, useState } from "react";

function ReferenceImage({ label }: { label: string }) {
  const [file, setFile] = useState<File>();
  const [error, setError] = useState("");
  const [image, setImage] = useState("");
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const frame = requestAnimationFrame(() => setImage(url));
    return () => {
      cancelAnimationFrame(frame);
      URL.revokeObjectURL(url);
    };
  }, [file]);
  return <div>
    <label>{label}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => {
      const next = event.target.files?.[0];
      if (!next) return;
      if (!["image/png", "image/jpeg", "image/webp"].includes(next.type) || next.size > 16000000) {
        setError("Choose a PNG, JPEG or WebP screenshot under 16 MB.");
        return;
      }
      setFile(next);
      setError("");
    }} /></label>
    {error && <p role="alert">{error}</p>}
    {file && image && <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="import-reference-image" src={image} alt={label} />
      <button type="button" onClick={() => { setFile(undefined); setImage(""); }}>Remove {label.toLowerCase()}</button>
    </>}
  </div>;
}

export function ImportReference() {
  return <details className="import-reference">
    <summary>Reference screenshots (optional)</summary>
    <p>Compare these screenshots with the editable draft beside them. The layout is generated from the HTML. Screenshots stay in this browser and serve as visual references.</p>
    <ReferenceImage label="Desktop screenshot" />
    <ReferenceImage label="Mobile screenshot" />
  </details>;
}

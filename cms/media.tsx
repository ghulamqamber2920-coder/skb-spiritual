"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
import { doc, getDocFromServer, Bytes } from "firebase/firestore";
import { database } from "./firebase";

export function Photo({
  id,
  alt,
  className,
  width = 800,
  height = 448,
}: {
  id: string;
  alt: string;
  className?: string;
  width?: number;
  height?: number;
}) {
  const [url, setUrl] = useState("");
  const remote = id.startsWith("asset-");
  useEffect(() => {
    if (!remote) return;
    let active = true,
      objectUrl = "";
    getDocFromServer(doc(database(), "skb", id))
      .then((snapshot) => {
        const bytes = snapshot.data()?.bytes;
        if (!active || !(bytes instanceof Bytes)) return;
        objectUrl = URL.createObjectURL(
          new Blob([new Uint8Array(bytes.toUint8Array())], {
            type: "image/webp",
          }),
        );
        setUrl(objectUrl);
      })
      .catch(() => {
        if (active) setUrl("");
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, remote]);
  if (remote && !url)
    return (
      <span
        role="img"
        aria-label={alt}
        className={className}
        style={{ display: "block", aspectRatio: width + "/" + height }}
      />
    );
  return (
    <Image
      unoptimized
      src={remote ? url : id.startsWith("editorial-") ? "/editorial/" + id + ".jpg" : "/services/" + id + ".webp"}
      alt={alt}
      className={className}
      width={width}
      height={height}
    />
  );
}

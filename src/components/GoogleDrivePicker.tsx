"use client";

import { useEffect, useRef, useState } from "react";

export interface DriveFolder {
  id: string;
  name: string;
}

interface Props {
  onSelect: (folders: DriveFolder[]) => void;
  disabled?: boolean;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    gapi: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    google: any;
  }
}

export default function GoogleDrivePicker({ onSelect, disabled, children, className, style }: Props) {
  const [ready, setReady] = useState(false);
  const [opening, setOpening] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;

    const existing = document.querySelector('script[src*="apis.google.com/js/api"]');
    if (existing) {
      window.gapi?.load("picker", () => setReady(true));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://apis.google.com/js/api.js";
    script.async = true;
    script.onload = () => window.gapi.load("picker", () => setReady(true));
    document.body.appendChild(script);
  }, []);

  async function open() {
    if (!ready || opening) return;
    setOpening(true);
    try {
      const res = await fetch("/api/integrations/google-drive/picker-token");
      if (!res.ok) return;
      const { accessToken } = await res.json();

      const apiKey = process.env.NEXT_PUBLIC_GOOGLE_PICKER_API_KEY;

      const view = new window.google.picker.DocsView(window.google.picker.ViewId.FOLDERS)
        .setSelectFolderEnabled(true)
        .setMimeTypes("application/vnd.google-apps.folder");

      let builder = new window.google.picker.PickerBuilder()
        .addView(view)
        .setOAuthToken(accessToken)
        .enableFeature(window.google.picker.Feature.MULTISELECT_ENABLED)
        .setCallback((data: { action: string; docs?: Array<{ id: string; name: string }> }) => {
          if (data.action === window.google.picker.Action.PICKED && data.docs) {
            onSelect(data.docs.map((d) => ({ id: d.id, name: d.name })));
          }
          if (
            data.action === window.google.picker.Action.PICKED ||
            data.action === window.google.picker.Action.CANCEL
          ) {
            setOpening(false);
          }
        });

      if (apiKey) builder = builder.setDeveloperKey(apiKey);

      builder.build().setVisible(true);
    } catch {
      setOpening(false);
    }
  }

  return (
    <button
      onClick={open}
      disabled={disabled || !ready || opening}
      className={className}
      style={style}
    >
      {children}
    </button>
  );
}

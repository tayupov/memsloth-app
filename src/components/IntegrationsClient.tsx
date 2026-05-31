"use client";

import { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import GoogleDrivePicker, { DriveFolder } from "@/components/GoogleDrivePicker";
import SlackChannelPicker, { SlackChannel } from "@/components/SlackChannelPicker";

type MemberConnection = {
  userId: string;
  name: string | null;
  email: string;
  connected: boolean;
};

type Props = {
  memberConnections: MemberConnection[];
  mcpUrl: string;
  driveConnected: boolean;
  driveFolders: DriveFolder[];
  driveLastSyncAt: string | null;
  slackConnected: boolean;
  slackTeamName: string | null;
  slackChannels: SlackChannel[];
  slackLastSyncAt: string | null;
  notionConnected: boolean;
  notionWorkspaceName: string | null;
  notionLastSyncAt: string | null;
};

function ClaudeIcon() {
  return (
    <div
      className="flex items-center justify-center shrink-0"
      style={{ width: 36, height: 36, borderRadius: 10, background: "#D97757" }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24">
        <path fill="white" d="m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z" />
      </svg>
    </div>
  );
}

function DriveIcon() {
  return (
    <div
      className="flex items-center justify-center shrink-0"
      style={{ width: 36, height: 36, borderRadius: 10, background: "white", border: "1px solid var(--border)" }}
    >
      <svg width="20" height="18" viewBox="0 0 112 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M8.46154 85.7051L13.3974 94.2308C14.4231 96.0256 15.8974 97.4359 17.6282 98.4615L35.2564 67.9487H0C0 69.9359 0.512821 71.9231 1.53846 73.7179L8.46154 85.7051Z" fill="#0066DA"/>
        <path d="M55.9615 32.0513L38.3333 1.53846C36.6026 2.5641 35.1282 3.97436 34.1026 5.76923L1.53846 62.1795C0.531683 63.9357 0.00134047 65.9244 0 67.9487H35.2564L55.9615 32.0513Z" fill="#00AC47"/>
        <path d="M94.2949 98.4615C96.0256 97.4359 97.5 96.0256 98.5256 94.2308L100.577 90.7051L110.385 73.7179C111.41 71.9231 111.923 69.9359 111.923 67.9487H76.6641L84.1667 82.6923L94.2949 98.4615Z" fill="#EA4335"/>
        <path d="M55.9615 32.0513L73.5898 1.53846C71.859 0.512821 69.8718 0 67.8205 0H44.1026C42.0513 0 40.0641 0.576923 38.3333 1.53846L55.9615 32.0513Z" fill="#00832D"/>
        <path d="M76.6667 67.9487H35.2564L17.6282 98.4615C19.359 99.4872 21.3462 100 23.3974 100H88.5256C90.5769 100 92.5641 99.4231 94.2949 98.4615L76.6667 67.9487Z" fill="#2684FC"/>
        <path d="M94.1026 33.9744L77.8205 5.76923C76.7949 3.97436 75.3205 2.5641 73.5897 1.53846L55.9615 32.0513L76.6667 67.9487H111.859C111.859 65.9615 111.346 63.9744 110.321 62.1795L94.1026 33.9744Z" fill="#FFBA00"/>
      </svg>
    </div>
  );
}

function SlackIcon() {
  return (
    <div
      className="flex items-center justify-center shrink-0"
      style={{ width: 36, height: 36, borderRadius: 10, background: "white", border: "1px solid var(--border)" }}
    >
      <svg width="20" height="20" viewBox="0 0 256 256">
        <path fill="#E01E5A" d="M53.8412698,161.320635 C53.8412698,176.152381 41.8539683,188.139683 27.0222222,188.139683 C12.1904762,188.139683 0.203174603,176.152381 0.203174603,161.320635 C0.203174603,146.488889 12.1904762,134.501587 27.0222222,134.501587 L53.8412698,134.501587 L53.8412698,161.320635 Z M67.2507937,161.320635 C67.2507937,146.488889 79.2380952,134.501587 94.0698413,134.501587 C108.901587,134.501587 120.888889,146.488889 120.888889,161.320635 L120.888889,228.368254 C120.888889,243.2 108.901587,255.187302 94.0698413,255.187302 C79.2380952,255.187302 67.2507937,243.2 67.2507937,228.368254 L67.2507937,161.320635 Z" />
        <path fill="#36C5F0" d="M94.0698413,53.6380952 C79.2380952,53.6380952 67.2507937,41.6507937 67.2507937,26.8190476 C67.2507937,11.9873016 79.2380952,-7.10542736e-15 94.0698413,-7.10542736e-15 C108.901587,-7.10542736e-15 120.888889,11.9873016 120.888889,26.8190476 L120.888889,53.6380952 L94.0698413,53.6380952 Z M94.0698413,67.2507937 C108.901587,67.2507937 120.888889,79.2380952 120.888889,94.0698413 C120.888889,108.901587 108.901587,120.888889 94.0698413,120.888889 L26.8190476,120.888889 C11.9873016,120.888889 0,108.901587 0,94.0698413 C0,79.2380952 11.9873016,67.2507937 26.8190476,67.2507937 L94.0698413,67.2507937 Z" />
        <path fill="#2EB67D" d="M201.549206,94.0698413 C201.549206,79.2380952 213.536508,67.2507937 228.368254,67.2507937 C243.2,67.2507937 255.187302,79.2380952 255.187302,94.0698413 C255.187302,108.901587 243.2,120.888889 228.368254,120.888889 L201.549206,120.888889 L201.549206,94.0698413 Z M188.139683,94.0698413 C188.139683,108.901587 176.152381,120.888889 161.320635,120.888889 C146.488889,120.888889 134.501587,108.901587 134.501587,94.0698413 L134.501587,26.8190476 C134.501587,11.9873016 146.488889,-1.42108547e-14 161.320635,-1.42108547e-14 C176.152381,-1.42108547e-14 188.139683,11.9873016 188.139683,26.8190476 L188.139683,94.0698413 Z" />
        <path fill="#ECB22E" d="M161.320635,201.549206 C176.152381,201.549206 188.139683,213.536508 188.139683,228.368254 C188.139683,243.2 176.152381,255.187302 161.320635,255.187302 C146.488889,255.187302 134.501587,243.2 134.501587,228.368254 L134.501587,201.549206 L161.320635,201.549206 Z M161.320635,188.139683 C146.488889,188.139683 134.501587,176.152381 134.501587,161.320635 C134.501587,146.488889 146.488889,134.501587 161.320635,134.501587 L228.571429,134.501587 C243.403175,134.501587 255.390476,146.488889 255.390476,161.320635 C255.390476,176.152381 243.403175,188.139683 228.571429,188.139683 L161.320635,188.139683 Z" />
      </svg>
    </div>
  );
}

function NotionIcon() {
  return (
    <div
      className="flex items-center justify-center shrink-0"
      style={{ width: 36, height: 36, borderRadius: 10, background: "white", border: "1px solid var(--border)" }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24">
        <path fill="#000000" d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z" />
      </svg>
    </div>
  );
}

type ConfirmModal =
  | { type: "drive" }
  | { type: "slack" }
  | { type: "notion" }
  | { type: "revoke"; userId: string; name: string };

function ConfirmDisconnectModal({
  modal,
  onConfirm,
  onCancel,
  busy,
}: {
  modal: ConfirmModal;
  onConfirm: () => void;
  onCancel: () => void;
  busy: boolean;
}) {
  const isRevoke = modal.type === "revoke";
  const title = isRevoke ? "Revoke access?" : "Disconnect integration?";
  const body = isRevoke
    ? `This will revoke Claude's access for ${(modal as { type: "revoke"; userId: string; name: string }).name}. They can reconnect at any time.`
    : "This will remove the integration and stop syncing. All previously extracted memories will remain.";
  const confirmLabel = isRevoke ? "Revoke" : "Disconnect";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.4)" }}
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-xl p-5 shadow-xl"
        style={{ background: "var(--bg)", border: "1px solid var(--border)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-sm font-semibold mb-1">{title}</h2>
        <p className="text-xs mb-5" style={{ color: "var(--text-muted)" }}>{body}</p>
        <div className="flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="text-xs px-3 py-1.5 rounded-md border transition-colors hover:bg-[var(--bg-subtle)]"
            style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className="text-xs px-3 py-1.5 rounded-md border transition-colors"
            style={{ borderColor: "#fca5a5", color: "#ef4444", background: "#fff1f2" }}
          >
            {busy ? `${confirmLabel}…` : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function ConnectedBadge({ label = "Connected" }: { label?: string }) {
  return (
    <span className="flex items-center gap-1 text-xs" style={{ color: "#22c55e" }}>
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: "#22c55e" }} />
      {label}
    </span>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <button
      onClick={handleCopy}
      className="shrink-0 p-1.5 rounded-md transition-colors hover:bg-[var(--border)]"
      style={{ color: copied ? "#22c55e" : "var(--text-muted)" }}
      aria-label="Copy to clipboard"
      title={copied ? "Copied!" : "Copy"}
    >
      {copied ? (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 6L9 17l-5-5" />
        </svg>
      ) : (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="9" y="9" width="13" height="13" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      )}
    </button>
  );
}

function ChipTag({
  label,
  onRemove,
  disabled,
}: {
  label: string;
  onRemove: () => void;
  disabled?: boolean;
}) {
  return (
    <span
      className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-full"
      style={{ background: "var(--bg-subtle)", border: "1px solid var(--border)", color: "var(--text)" }}
    >
      {label}
      <button
        onClick={onRemove}
        disabled={disabled}
        className="ml-0.5 leading-none opacity-40 hover:opacity-90 transition-opacity"
        aria-label={`Remove ${label}`}
      >
        <svg width="10" height="10" viewBox="0 0 18 18" fill="none">
          <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
    </span>
  );
}

export default function IntegrationsClient({
  memberConnections,
  mcpUrl,
  driveConnected,
  driveFolders: initialFolders,
  driveLastSyncAt,
  slackConnected,
  slackTeamName,
  slackChannels: initialSlackChannels,
  slackLastSyncAt,
  notionConnected,
  notionWorkspaceName,
  notionLastSyncAt,
}: Props) {
  const [members, setMembers] = useState(memberConnections);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState<ConfirmModal | null>(null);

  const [isDriveConnected, setIsDriveConnected] = useState(driveConnected);
  const [driveDisconnecting, setDriveDisconnecting] = useState(false);
  const [folders, setFolders] = useState<DriveFolder[]>(initialFolders);
  const [savingFolders, setSavingFolders] = useState(false);
  const [driveSyncStatus, setDriveSyncStatus] = useState<
    | { state: "idle" }
    | { state: "syncing" }
    | { state: "done"; filesFound: number; ingested: number }
    | { state: "error" }
  >({ state: "idle" });

  const [isSlackConnected, setIsSlackConnected] = useState(slackConnected);
  const [slackDisconnecting, setSlackDisconnecting] = useState(false);
  const [slackChannels, setSlackChannels] = useState<SlackChannel[]>(initialSlackChannels);
  const [savingSlackChannels, setSavingSlackChannels] = useState(false);
  const [slackSyncStatus, setSlackSyncStatus] = useState<
    | { state: "idle" }
    | { state: "syncing" }
    | { state: "done"; messagesFound: number; ingested: number }
    | { state: "error" }
  >({ state: "idle" });
  const [autoOpenSlackPicker, setAutoOpenSlackPicker] = useState(false);

  const [isNotionConnected, setIsNotionConnected] = useState(notionConnected);
  const [notionDisconnecting, setNotionDisconnecting] = useState(false);
  const [notionSyncStatus, setNotionSyncStatus] = useState<
    | { state: "idle" }
    | { state: "syncing" }
    | { state: "done"; pagesFound: number; ingested: number }
    | { state: "error" }
  >({ state: "idle" });

  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    if (searchParams.get("slack") === "setup" && isSlackConnected) {
      setAutoOpenSlackPicker(true);
      router.replace("/integrations");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleRevoke(userId: string) {
    setConfirmModal(null);
    setRevoking(userId);
    try {
      const res = await fetch("/api/workspace/integrations", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "MCP_CLAUDE", userId }),
      });
      if (!res.ok) return;
      setMembers((prev) =>
        prev.map((m) => (m.userId === userId ? { ...m, connected: false } : m))
      );
    } finally {
      setRevoking(null);
    }
  }

  async function saveFolders(next: DriveFolder[]) {
    setSavingFolders(true);
    let folderAdded = false;
    try {
      const res = await fetch("/api/integrations/google-drive/folders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folders: next }),
      });
      const data = await res.json();
      folderAdded = !!data.folderAdded;
      setFolders(next);
    } finally {
      setSavingFolders(false);
    }

    if (folderAdded) {
      setDriveSyncStatus({ state: "syncing" });
      try {
        const res = await fetch("/api/integrations/google-drive/sync", { method: "POST" });
        const data = await res.json();
        setDriveSyncStatus({ state: "done", filesFound: data.filesFound, ingested: data.ingested });
      } catch {
        setDriveSyncStatus({ state: "error" });
      }
    }
  }

  async function handleFoldersSelected(picked: DriveFolder[]) {
    const merged = [
      ...folders,
      ...picked.filter((p) => !folders.some((f) => f.id === p.id)),
    ];
    await saveFolders(merged);
  }

  async function handleRemoveFolder(id: string) {
    await saveFolders(folders.filter((f) => f.id !== id));
  }

  async function handleDriveDisconnect() {
    setConfirmModal(null);
    setDriveDisconnecting(true);
    try {
      const res = await fetch("/api/integrations/google-drive/disconnect", { method: "DELETE" });
      if (!res.ok) return;
      setIsDriveConnected(false);
      setFolders([]);
    } finally {
      setDriveDisconnecting(false);
    }
  }

  async function saveSlackChannels(next: SlackChannel[]) {
    setSavingSlackChannels(true);
    let channelAdded = false;
    try {
      const res = await fetch("/api/integrations/slack/channels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channels: next }),
      });
      const data = await res.json();
      channelAdded = !!data.channelAdded;
      setSlackChannels(next);
    } finally {
      setSavingSlackChannels(false);
    }

    if (channelAdded) {
      setSlackSyncStatus({ state: "syncing" });
      try {
        const res = await fetch("/api/integrations/slack/sync", { method: "POST" });
        const data = await res.json();
        setSlackSyncStatus({ state: "done", messagesFound: data.messagesFound, ingested: data.ingested });
      } catch {
        setSlackSyncStatus({ state: "error" });
      }
    }
  }

  async function handleSlackDisconnect() {
    setConfirmModal(null);
    setSlackDisconnecting(true);
    try {
      const res = await fetch("/api/integrations/slack/disconnect", { method: "DELETE" });
      if (!res.ok) return;
      setIsSlackConnected(false);
      setSlackChannels([]);
    } finally {
      setSlackDisconnecting(false);
    }
  }

  async function handleChannelsSelected(picked: SlackChannel[]) {
    const merged = [
      ...slackChannels,
      ...picked.filter((p) => !slackChannels.some((c) => c.id === p.id)),
    ];
    await saveSlackChannels(merged);
  }

  async function handleRemoveSlackChannel(id: string) {
    await saveSlackChannels(slackChannels.filter((c) => c.id !== id));
  }

  async function handleNotionDisconnect() {
    setConfirmModal(null);
    setNotionDisconnecting(true);
    try {
      const res = await fetch("/api/integrations/notion/disconnect", { method: "DELETE" });
      if (!res.ok) return;
      setIsNotionConnected(false);
    } finally {
      setNotionDisconnecting(false);
    }
  }

  async function handleDriveSync() {
    setDriveSyncStatus({ state: "syncing" });
    try {
      const res = await fetch("/api/integrations/google-drive/sync", { method: "POST" });
      const data = await res.json();
      setDriveSyncStatus({ state: "done", filesFound: data.filesFound, ingested: data.ingested });
    } catch {
      setDriveSyncStatus({ state: "error" });
    }
  }

  async function handleSlackSync() {
    setSlackSyncStatus({ state: "syncing" });
    try {
      const res = await fetch("/api/integrations/slack/sync", { method: "POST" });
      const data = await res.json();
      setSlackSyncStatus({ state: "done", messagesFound: data.messagesFound, ingested: data.ingested });
    } catch {
      setSlackSyncStatus({ state: "error" });
    }
  }

  async function handleNotionSync() {
    setNotionSyncStatus({ state: "syncing" });
    try {
      const res = await fetch("/api/integrations/notion/sync", { method: "POST" });
      const data = await res.json();
      setNotionSyncStatus({ state: "done", pagesFound: data.pagesFound, ingested: data.ingested });
    } catch {
      setNotionSyncStatus({ state: "error" });
    }
  }

  const connectedCount = members.filter((m) => m.connected).length;

  return (
    <div className="space-y-4">

      {/* ── Claude MCP ── */}
      <div className="card p-5">
        <div className="flex items-start gap-3 mb-5">
          <ClaudeIcon />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold">Claude</span>
              {connectedCount > 0 && <ConnectedBadge label={`${connectedCount} connected`} />}
            </div>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              Give Claude access to your team&apos;s memories via our hosted MCP server.
            </p>
          </div>
        </div>

        {/* Member list */}
        <div
          className="rounded-lg divide-y mb-4 overflow-hidden"
          style={{ border: "1px solid var(--border)" }}
        >
          {members.map((m) => (
            <div key={m.userId} className="flex items-center gap-3 px-4 py-3">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0"
                style={{ background: "var(--bg-subtle)", color: "var(--text-muted)" }}
              >
                {(m.name ?? m.email)[0].toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                {m.name && <p className="text-xs font-medium truncate">{m.name}</p>}
                <p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
                  {m.email}
                </p>
              </div>
              {m.connected ? (
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    onClick={() => setConfirmModal({ type: "revoke", userId: m.userId, name: m.name ?? m.email })}
                    disabled={revoking === m.userId}
                    className="text-xs px-2.5 py-1 rounded-md border transition-colors hover:bg-[var(--bg-subtle)]"
                    style={{ borderColor: "#fca5a5", color: "#ef4444" }}
                  >
                    {revoking === m.userId ? "Revoking…" : "Revoke"}
                  </button>
                </div>
              ) : (
                <span className="text-xs shrink-0" style={{ color: "var(--text-dim)" }}>
                  Not connected
                </span>
              )}
            </div>
          ))}
        </div>

        {/* MCP URL */}
        <div>
          <p className="text-xs mb-1.5 font-medium" style={{ color: "var(--text-muted)" }}>
            Add in Claude Settings → Connectors
          </p>
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-lg"
            style={{ background: "var(--bg-subtle)", border: "1px solid var(--border)" }}
          >
            <span className="flex-1 text-xs font-mono truncate" style={{ color: "var(--text)" }}>
              {mcpUrl}
            </span>
            <CopyButton text={mcpUrl} />
          </div>
        </div>
      </div>

      {/* ── Google Drive ── */}
      <div className="card p-5">
        <div className={`flex items-start gap-3${isDriveConnected ? " mb-5" : ""}`}>
          <DriveIcon />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold">Google Drive</span>
                {isDriveConnected && <ConnectedBadge />}
              </div>
              {isDriveConnected ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={handleDriveSync}
                    disabled={driveSyncStatus.state === "syncing" || savingFolders}
                    className="text-xs px-2.5 py-1 rounded-md border transition-colors hover:bg-[var(--bg-subtle)]"
                    style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
                  >
                    {driveSyncStatus.state === "syncing" ? "Syncing…" : "Sync now"}
                  </button>
                  <button
                    onClick={() => setConfirmModal({ type: "drive" })}
                    disabled={driveDisconnecting}
                    className="text-xs px-2.5 py-1 rounded-md border transition-colors hover:bg-[var(--bg-subtle)]"
                    style={{ borderColor: "#fca5a5", color: "#ef4444" }}
                  >
                    Disconnect
                  </button>
                </div>
              ) : (
                <a
                  href="/api/integrations/google-drive/connect"
                  className="text-xs px-2.5 py-1 rounded-md border transition-colors hover:bg-[var(--bg-subtle)] shrink-0"
                  style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
                >
                  Connect
                </a>
              )}
            </div>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              Automatically extract memories from docs and files in your team Drive.
            </p>
          </div>
        </div>

        {isDriveConnected && (
          <div className="space-y-3">
            {folders.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {folders.map((f) => (
                  <ChipTag
                    key={f.id}
                    label={f.name}
                    onRemove={() => handleRemoveFolder(f.id)}
                    disabled={savingFolders}
                  />
                ))}
              </div>
            ) : (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                No folders selected — add a folder to start syncing.
              </p>
            )}

            {driveSyncStatus.state === "done" && driveSyncStatus.filesFound > 0 && (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                {`Sync complete — ${driveSyncStatus.ingested} of ${driveSyncStatus.filesFound} file(s) queued`}
              </p>
            )}
            {driveSyncStatus.state === "error" && (
              <p className="text-xs" style={{ color: "var(--color-error, #ef4444)" }}>
                Sync failed — will retry on next cron run
              </p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <GoogleDrivePicker
                onSelect={handleFoldersSelected}
                disabled={savingFolders}
                className="text-xs px-3 py-1.5 rounded-md border transition-colors hover:bg-[var(--bg-subtle)]"
                style={{ borderColor: "var(--border)" }}
              >
                {savingFolders ? "Saving…" : "+ Add folder"}
              </GoogleDrivePicker>
            </div>
          </div>
        )}
      </div>

      {/* ── Slack ── */}
      <div className="card p-5">
        <div className={`flex items-start gap-3${isSlackConnected ? " mb-5" : ""}`}>
          <SlackIcon />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold">Slack</span>
                {isSlackConnected && <ConnectedBadge />}
              </div>
              {isSlackConnected ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={handleSlackSync}
                    disabled={slackSyncStatus.state === "syncing" || savingSlackChannels}
                    className="text-xs px-2.5 py-1 rounded-md border transition-colors hover:bg-[var(--bg-subtle)]"
                    style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
                  >
                    {slackSyncStatus.state === "syncing" ? "Syncing…" : "Sync now"}
                  </button>
                  <button
                    onClick={() => setConfirmModal({ type: "slack" })}
                    disabled={slackDisconnecting}
                    className="text-xs px-2.5 py-1 rounded-md border transition-colors hover:bg-[var(--bg-subtle)]"
                    style={{ borderColor: "#fca5a5", color: "#ef4444" }}
                  >
                    Disconnect
                  </button>
                </div>
              ) : (
                <a
                  href="/api/integrations/slack/connect"
                  className="text-xs px-2.5 py-1 rounded-md border transition-colors hover:bg-[var(--bg-subtle)] shrink-0"
                  style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
                >
                  Connect
                </a>
              )}
            </div>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              Capture decisions and context from your Slack channels.
            </p>
          </div>
        </div>

        {isSlackConnected && (
          <div className="space-y-3">
            {slackSyncStatus.state === "done" && slackSyncStatus.messagesFound > 0 && (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                {`Sync complete — ${slackSyncStatus.ingested} of ${slackSyncStatus.messagesFound} message(s) queued`}
              </p>
            )}
            {slackSyncStatus.state === "error" && (
              <p className="text-xs" style={{ color: "var(--color-error, #ef4444)" }}>
                Sync failed — will retry on next cron run
              </p>
            )}

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {slackChannels.map((c) => (
                <ChipTag
                  key={c.id}
                  label={`#${c.name}`}
                  onRemove={() => handleRemoveSlackChannel(c.id)}
                  disabled={savingSlackChannels}
                />
              ))}
              <SlackChannelPicker
                onSelect={handleChannelsSelected}
                teamName={slackTeamName}
                disabled={savingSlackChannels}
                autoOpen={autoOpenSlackPicker}
                className="text-xs px-3 py-1.5 rounded-md border transition-colors hover:bg-[var(--bg-subtle)]"
                style={{ borderColor: "var(--border)" }}
              >
                {savingSlackChannels ? "Saving…" : "+ Add channel"}
              </SlackChannelPicker>
            </div>

            <p className="text-xs" style={{ color: "var(--text-dim)" }}>
              To add a private channel, invite the bot first:{" "}
              <span className="font-mono" style={{ color: "var(--text-muted)" }}>
                /invite @memsloth
              </span>
            </p>
          </div>
        )}
      </div>

      {/* ── Notion ── */}
      <div className="card p-5">
        <div className={`flex items-start gap-3${isNotionConnected ? " mb-5" : ""}`}>
          <NotionIcon />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold">Notion</span>
                {isNotionConnected && <ConnectedBadge />}
              </div>
              {isNotionConnected ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={handleNotionSync}
                    disabled={notionSyncStatus.state === "syncing"}
                    className="text-xs px-2.5 py-1 rounded-md border transition-colors hover:bg-[var(--bg-subtle)]"
                    style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
                  >
                    {notionSyncStatus.state === "syncing" ? "Syncing…" : "Sync now"}
                  </button>
                  <button
                    onClick={() => setConfirmModal({ type: "notion" })}
                    disabled={notionDisconnecting}
                    className="text-xs px-2.5 py-1 rounded-md border transition-colors hover:bg-[var(--bg-subtle)]"
                    style={{ borderColor: "#fca5a5", color: "#ef4444" }}
                  >
                    Disconnect
                  </button>
                </div>
              ) : (
                <a
                  href="/api/integrations/notion/connect"
                  className="text-xs px-2.5 py-1 rounded-md border transition-colors hover:bg-[var(--bg-subtle)] shrink-0"
                  style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
                >
                  Connect
                </a>
              )}
            </div>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              Capture knowledge and decisions from your Notion pages.
            </p>
          </div>
        </div>

        {isNotionConnected && (
          <div className="space-y-3">
            {notionWorkspaceName && (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                Workspace:{" "}
                <span className="font-medium" style={{ color: "var(--text)" }}>
                  {notionWorkspaceName}
                </span>
              </p>
            )}

            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              All pages shared during Notion OAuth are synced automatically.
            </p>

            {notionSyncStatus.state === "done" && notionSyncStatus.pagesFound > 0 && (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                {`Sync complete — ${notionSyncStatus.ingested} of ${notionSyncStatus.pagesFound} page(s) queued`}
              </p>
            )}
            {notionSyncStatus.state === "error" && (
              <p className="text-xs" style={{ color: "var(--color-error, #ef4444)" }}>
                Sync failed — will retry on next cron run
              </p>
            )}

          </div>
        )}
      </div>

      {confirmModal && (
        <ConfirmDisconnectModal
          modal={confirmModal}
          onCancel={() => setConfirmModal(null)}
          onConfirm={() => {
            if (confirmModal.type === "drive") handleDriveDisconnect();
            else if (confirmModal.type === "slack") handleSlackDisconnect();
            else if (confirmModal.type === "notion") handleNotionDisconnect();
            else handleRevoke(confirmModal.userId);
          }}
          busy={
            confirmModal.type === "drive" ? driveDisconnecting :
            confirmModal.type === "slack" ? slackDisconnecting :
            confirmModal.type === "notion" ? notionDisconnecting :
            revoking === confirmModal.userId
          }
        />
      )}
    </div>
  );
}

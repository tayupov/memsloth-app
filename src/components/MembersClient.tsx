"use client";

import { useState } from "react";

type MemberRole = "OWNER" | "ADMIN" | "MEMBER";
type MemberStatus = "ACTIVE" | "SUSPENDED";

type Member = {
  id: string;
  userId: string;
  name: string | null;
  email: string;
  role: MemberRole;
  status: MemberStatus;
};

type PendingInvite = {
  token: string;
  email: string;
  expiresAt: string;
};

type Props = {
  initialMembers: Member[];
  initialInvites: PendingInvite[];
  currentUserId: string;
  currentRole: MemberRole;
  workspacePlan: "FREE" | "TEAM";
};

const ROLE_ORDER: Record<MemberRole, number> = { OWNER: 0, ADMIN: 1, MEMBER: 2 };

export default function MembersClient({ initialMembers, initialInvites, currentUserId, currentRole, workspacePlan }: Props) {
  const [members, setMembers] = useState(() =>
    [...initialMembers].sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role])
  );
  const [pendingInvites, setPendingInvites] = useState<PendingInvite[]>(initialInvites);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState("");

  const canManage = currentRole === "OWNER" || currentRole === "ADMIN";

  function closeModal() {
    setInviteOpen(false);
    setInviteEmail("");
    setInviteError("");
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviteLoading(true);
    setInviteError("");
    try {
      const res = await fetch("/api/workspace/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setInviteError(
          data.error === "PLAN_LIMIT_REACHED"
            ? data.message
            : (data.error ?? "Something went wrong")
        );
        return;
      }
      setPendingInvites((prev) => {
        const filtered = prev.filter((i) => i.email !== inviteEmail.trim().toLowerCase());
        return [{ token: data.token, email: inviteEmail.trim().toLowerCase(), expiresAt: data.expiresAt }, ...filtered];
      });
      closeModal();
    } finally {
      setInviteLoading(false);
    }
  }

  async function handleRoleChange(membershipId: string, newRole: "ADMIN" | "MEMBER") {
    const res = await fetch(`/api/workspace/members/${membershipId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: newRole }),
    });
    if (!res.ok) return;
    setMembers((prev) =>
      [...prev.map((m) => (m.id === membershipId ? { ...m, role: newRole } : m))].sort(
        (a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]
      )
    );
  }

  async function handleAction(membershipId: string, action: "suspend" | "activate" | "remove") {
    const res = await fetch(`/api/workspace/members/${membershipId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (!res.ok) return;
    if (action === "remove") {
      setMembers((prev) => prev.filter((m) => m.id !== membershipId));
    } else {
      const newStatus: MemberStatus = action === "suspend" ? "SUSPENDED" : "ACTIVE";
      setMembers((prev) =>
        prev.map((m) => (m.id === membershipId ? { ...m, status: newStatus } : m))
      );
    }
  }

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-medium">
          Members
          <span className="ml-2 text-xs font-normal" style={{ color: "var(--text-muted)" }}>
            {members.length + pendingInvites.length}
          </span>
        </h2>
        {canManage && (
          workspacePlan === "FREE" ? (
            <span
              className="text-xs"
              style={{ color: "var(--text-muted)" }}
              title="Upgrade to Team to invite members"
            >
              Upgrade to invite
            </span>
          ) : (
            <button onClick={() => setInviteOpen(true)} className="btn btn-primary">
              Invite
            </button>
          )
        )}
      </div>

      <div className="card divide-y divide-[var(--border)]">
        {members.map((m) => {
          const isOwner = m.role === "OWNER";
          const isSelf = m.userId === currentUserId;
          const showActions = canManage && !isOwner && !isSelf;

          return (
            <div key={m.id} className="flex items-center gap-3 px-4 py-3">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium shrink-0"
                style={{ background: "var(--bg-subtle)", color: "var(--text-muted)" }}
              >
                {(m.name ?? m.email)[0].toUpperCase()}
              </div>

              <div className="min-w-0 flex-1">
                {m.name && <p className="text-sm truncate">{m.name}</p>}
                <p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
                  {m.email}
                </p>
              </div>

              <RoleBadge role={m.role} />

              {m.status === "SUSPENDED" && (
                <span
                  className="text-xs px-2 py-0.5 rounded"
                  style={{ background: "var(--bg-subtle)", color: "var(--text-muted)" }}
                >
                  Suspended
                </span>
              )}

              {showActions && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => handleRoleChange(m.id, m.role === "ADMIN" ? "MEMBER" : "ADMIN")}
                    className="text-xs px-2 py-1 rounded border transition-colors hover:bg-[var(--bg-subtle)]"
                    style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
                  >
                    {m.role === "ADMIN" ? "Make member" : "Make admin"}
                  </button>

                  {m.status === "ACTIVE" ? (
                    <button
                      onClick={() => handleAction(m.id, "suspend")}
                      className="text-xs px-2 py-1 rounded border transition-colors hover:bg-[var(--bg-subtle)]"
                      style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
                    >
                      Suspend
                    </button>
                  ) : (
                    <button
                      onClick={() => handleAction(m.id, "activate")}
                      className="text-xs px-2 py-1 rounded border transition-colors hover:bg-[var(--bg-subtle)]"
                      style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
                    >
                      Activate
                    </button>
                  )}

                  <button
                    onClick={() => handleAction(m.id, "remove")}
                    className="text-xs px-2 py-1 rounded border transition-colors hover:bg-[var(--bg-subtle)]"
                    style={{ borderColor: "var(--border)", color: "#ef4444" }}
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {pendingInvites.map((invite) => (
          <div key={invite.token} className="flex items-center gap-3 px-4 py-3">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium shrink-0"
              style={{ background: "var(--bg-subtle)", color: "var(--text-muted)" }}
            >
              {invite.email[0].toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
                {invite.email}
              </p>
            </div>
            <span className="text-xs shrink-0" style={{ color: "var(--text-muted)" }}>
              Invited
            </span>
          </div>
        ))}
      </div>

      {inviteOpen && (
        <div
          className="fixed inset-0 flex items-center justify-center z-50"
          style={{ background: "rgba(0,0,0,0.4)" }}
          onClick={(e) => { if (e.target === e.currentTarget) closeModal(); }}
        >
          <div
            className="rounded-xl p-6 w-full max-w-sm shadow-lg"
            style={{ background: "var(--bg)", border: "1px solid var(--border)" }}
          >
            <h3 className="text-sm font-medium mb-4">Invite member</h3>
            <form onSubmit={handleInvite} className="space-y-3">
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Email address"
                className="w-full text-sm px-3 py-2 rounded-lg border outline-none"
                style={{ borderColor: "var(--border)", background: "var(--bg)" }}
                required
                // eslint-disable-next-line jsx-a11y/no-autofocus
                autoFocus
              />
              {inviteError && (
                <p className="text-xs" style={{ color: "#ef4444" }}>
                  {inviteError}
                </p>
              )}
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={closeModal} className="btn btn-outline">
                  Cancel
                </button>
                <button type="submit" disabled={inviteLoading} className="btn btn-primary">
                  {inviteLoading ? "Sending…" : "Send invite"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

function RoleBadge({ role }: { role: MemberRole }) {
  const muted = role !== "OWNER";
  return (
    <span
      className="text-xs shrink-0"
      style={{ color: muted ? "var(--text-muted)" : "var(--text)" }}
    >
      {role.charAt(0) + role.slice(1).toLowerCase()}
    </span>
  );
}

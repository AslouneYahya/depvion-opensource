"use client";

import { useCallback, useEffect, useState } from "react";
import { type SavedProject, type Session } from "./store";
import type { ScanResult } from "./types";
import type { ProjectRecord } from "./server/projects";
import type { PublicUser } from "./server/auth";

// ─── Session: real DB-backed via /api/auth ──────────────────────────

interface SessionState {
  status: "loading" | "authed" | "anon";
  user: PublicUser | null;
}

let sessionListeners = new Set<() => void>();
let sessionState: SessionState = { status: "loading", user: null };

function broadcastSession() {
  sessionListeners.forEach((l) => l());
}

async function fetchSession() {
  try {
    const res = await fetch("/api/auth/me", { cache: "no-store" });
    const data = (await res.json()) as { user: PublicUser | null };
    sessionState = data.user
      ? { status: "authed", user: data.user }
      : { status: "anon", user: null };
  } catch {
    sessionState = { status: "anon", user: null };
  }
  broadcastSession();
}

let initialized = false;

export function useSession() {
  const [, setTick] = useState(0);

  useEffect(() => {
    const listener = () => setTick((t) => t + 1);
    sessionListeners.add(listener);
    if (!initialized) {
      initialized = true;
      fetchSession();
    }
    return () => {
      sessionListeners.delete(listener);
    };
  }, []);

  const user = sessionState.user;
  const isLoading = sessionState.status === "loading";

  // Map to a Session-shaped object so existing components keep working.
  const session: Session | null = user
    ? {
        email: user.email,
        name: user.name,
        avatarInitials:
          user.name
            .split(/[.\s_-]+/)
            .map((s) => s[0])
            .filter(Boolean)
            .slice(0, 2)
            .join("")
            .toUpperCase() || user.name.slice(0, 2).toUpperCase(),
        signedInAt: user.createdAt,
        plan: user.plan,
      }
    : null;

  const signUp = useCallback(
    async (email: string, password: string, name?: string) => {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password, name }),
      });
      const data = (await res.json()) as { user?: PublicUser; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not create account.");
      sessionState = { status: "authed", user: data.user! };
      broadcastSession();
      return data.user!;
    },
    []
  );

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await fetch("/api/auth/signin", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json()) as { user?: PublicUser; error?: string };
    if (!res.ok) throw new Error(data.error ?? "Sign-in failed.");
    sessionState = { status: "authed", user: data.user! };
    broadcastSession();
    return data.user!;
  }, []);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/signout", { method: "POST" });
    sessionState = { status: "anon", user: null };
    broadcastSession();
  }, []);

  return { session, user, isLoading, signUp, signIn, signOut, refresh: fetchSession };
}

// ─── Projects: real DB-backed via /api/projects ─────────────────────

let projectsState: ProjectRecord[] = [];
let projectsLoaded = false;
let projectsListeners = new Set<() => void>();

function broadcastProjects() {
  projectsListeners.forEach((l) => l());
}

async function fetchProjects() {
  try {
    const res = await fetch("/api/projects", { cache: "no-store" });
    if (res.status === 401) {
      projectsState = [];
      projectsLoaded = true;
      broadcastProjects();
      return;
    }
    const data = (await res.json()) as { projects: ProjectRecord[] };
    projectsState = data.projects ?? [];
    projectsLoaded = true;
    broadcastProjects();
  } catch {
    projectsState = [];
    projectsLoaded = true;
    broadcastProjects();
  }
}

function projectToSaved(p: ProjectRecord): SavedProject {
  return {
    id: p.id,
    name: p.name,
    ecosystem: p.ecosystem,
    filename: p.filename,
    score: p.score,
    totalDeps: p.totalDeps,
    counts: p.counts,
    trend: p.trend,
    dependencies: p.dependencies,
    lastScannedAt: p.lastScannedAt,
    starred: p.starred,
    source: "imported",
  };
}

export interface ScanSource {
  filename: string;
  content: string;
}

export function useProjects() {
  const [, setTick] = useState(0);
  const { user } = useSession();

  useEffect(() => {
    const listener = () => setTick((t) => t + 1);
    projectsListeners.add(listener);
    return () => {
      projectsListeners.delete(listener);
    };
  }, []);

  // Refetch on auth changes.
  useEffect(() => {
    if (user) fetchProjects();
    else {
      projectsState = [];
      projectsLoaded = true;
      broadcastProjects();
    }
  }, [user]);

  const projects: SavedProject[] = projectsState.map(projectToSaved);
  const records = projectsState;

  const addFromScan = useCallback(
    async (
      scan: ScanResult,
      source: ScanSource,
      name?: string
    ): Promise<SavedProject> => {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          filename: source.filename,
          content: source.content,
          name,
        }),
      });
      const data = (await res.json()) as { project?: ProjectRecord; error?: string };
      if (!res.ok || !data.project) {
        throw new Error(data.error ?? "Could not save project.");
      }
      projectsState = [data.project, ...projectsState];
      broadcastProjects();
      return projectToSaved(data.project);
    },
    []
  );

  const remove = useCallback(async (id: string) => {
    const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
    if (res.ok) {
      projectsState = projectsState.filter((p) => p.id !== id);
      broadcastProjects();
    }
  }, []);

  const star = useCallback(async (id: string) => {
    const current = projectsState.find((p) => p.id === id);
    if (!current) return;
    const res = await fetch(`/api/projects/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ starred: !current.starred }),
    });
    const data = (await res.json()) as { project?: ProjectRecord };
    if (data.project) {
      projectsState = projectsState.map((p) => (p.id === id ? data.project! : p));
      broadcastProjects();
    }
  }, []);

  const rescan = useCallback(async (id: string) => {
    const res = await fetch(`/api/projects/${id}/rescan`, { method: "POST" });
    const data = (await res.json()) as { project?: ProjectRecord };
    if (data.project) {
      projectsState = projectsState.map((p) => (p.id === id ? data.project! : p));
      broadcastProjects();
    }
  }, []);

  const reset = useCallback(async () => {
    // V1: just refetch from server. There's no "seed" set anymore.
    await fetchProjects();
  }, []);

  return {
    projects,
    records,
    isLoaded: projectsLoaded,
    addFromScan,
    remove,
    star,
    rescan,
    reset,
    setProjects: () => {},
  };
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  href?: string;
  createdAt: string;
  read: boolean;
  tone: "info" | "warn" | "critical";
}

// ─── Notifications: real DB-backed via /api/notifications ────────────

let notificationsState: Notification[] = [];
let notificationsLoaded = false;
let notificationsListeners = new Set<() => void>();

function broadcastNotifications() {
  notificationsListeners.forEach((l) => l());
}

async function fetchNotifications() {
  try {
    const res = await fetch("/api/notifications", { cache: "no-store" });
    if (res.status === 401) {
      notificationsState = [];
      notificationsLoaded = true;
      broadcastNotifications();
      return;
    }
    const data = (await res.json()) as { notifications: Notification[] };
    notificationsState = data.notifications ?? [];
    notificationsLoaded = true;
    broadcastNotifications();
  } catch {
    notificationsState = [];
    notificationsLoaded = true;
    broadcastNotifications();
  }
}

export function useNotifications() {
  const [, setTick] = useState(0);
  const { user } = useSession();

  useEffect(() => {
    const listener = () => setTick((t) => t + 1);
    notificationsListeners.add(listener);
    return () => {
      notificationsListeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    if (user) fetchNotifications();
    else {
      notificationsState = [];
      notificationsLoaded = true;
      broadcastNotifications();
    }
  }, [user]);

  const list = notificationsState;
  const unreadCount = list.filter((n) => !n.read).length;

  const markAllRead = useCallback(async () => {
    notificationsState = notificationsState.map((n) => ({ ...n, read: true }));
    broadcastNotifications();
    await fetch("/api/notifications", { method: "PATCH" }).catch(() => {});
  }, []);

  const markRead = useCallback(async (id: string) => {
    notificationsState = notificationsState.map((n) =>
      n.id === id ? { ...n, read: true } : n
    );
    broadcastNotifications();
    await fetch(`/api/notifications/${id}`, { method: "PATCH" }).catch(() => {});
  }, []);

  const dismiss = useCallback(async (id: string) => {
    notificationsState = notificationsState.filter((n) => n.id !== id);
    broadcastNotifications();
    await fetch(`/api/notifications/${id}`, { method: "DELETE" }).catch(() => {});
  }, []);

  return { list, unreadCount, markAllRead, markRead, dismiss };
}

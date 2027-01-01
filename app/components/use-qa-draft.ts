"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { z } from "zod";
import { isValidOptionalPhone } from "@/lib/qa-intake";

const emailAddress = z.string().email().max(180);
export function validContact(name: string, email: string) {
  return Boolean(name.trim()) && emailAddress.safeParse(email.trim()).success;
}

type Answers = {
  fullName: string; email: string; phone: string; question: string; trip: string;
  interests: string[]; timing: string; partySize: string; sessionDate: string;
};

type Draft = {
  id: string; key: string; revision: number; saved: string | null; usedToken: string;
  creating?: Promise<boolean>;
  pending?: { payload: string; task: Promise<boolean> };
};

// Keep the write credential in memory only. The final submission uses the
// same ID, but never receives the draft key, and has its own verification.
export function useQaDraft(answers: Answers, token: string, trap: RefObject<HTMLInputElement | null>, active: boolean) {
  const draft = useRef<Draft | null>(null);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);
  const payload = active && validContact(answers.fullName, answers.email) ? JSON.stringify({
    ...answers, fullName: answers.fullName.trim(), email: answers.email.trim(),
    phone: isValidOptionalPhone(answers.phone) ? answers.phone.trim() : "",
  }) : "";

  const getDraft = useCallback(() => {
    draft.current ??= { id: crypto.randomUUID(), key: crypto.randomUUID(), revision: 0, saved: null, usedToken: "" };
    return draft.current;
  }, []);

  const flush = useCallback(async () => {
    if (!payload || trap.current?.value) return false;
    const record = getDraft();
    if (record.creating && !(await record.creating)) return false;
    if (record.pending?.payload === payload) return record.pending.task;
    if (!record.pending && record.saved === payload) return true;
    const first = record.saved === null;
    if (first && (!token || record.usedToken === token)) return false;
    if (first) record.usedToken = token;
    const revision = ++record.revision;
    const task = fetch("/api/qa-intake/draft", {
      method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...JSON.parse(payload), submissionId: record.id, writeKey: record.key, revision,
        pagePath: window.location.pathname, turnstileToken: first ? token : undefined,
      }),
    }).then(async response => response.ok && (await response.json() as { ok?: boolean }).ok === true).catch(() => false);
    record.pending = { payload, task };
    if (first) record.creating = task;
    const ok = await task;
    if (first) record.creating = undefined;
    if (record === draft.current && revision === record.revision) {
      record.pending = undefined;
      if (ok) {
        record.saved = payload;
        setStarted(true);
      } else if (!first) {
        record.saved = "";
      }
      setFailed(!ok);
    }
    return ok;
  }, [getDraft, payload, token, trap]);

  useEffect(() => {
    if (!payload || (!started && !token)) return;
    const save = () => { void flush(); };
    const onVisibility = () => { if (document.visibilityState === "hidden") save(); };
    const timer = window.setTimeout(save, 750);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", save);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", save);
    };
  }, [flush, payload, started, token]);

  function clear() {
    draft.current = null;
    setStarted(false);
    setFailed(false);
  }
  return { started, failed, flush, clear, submissionId: () => getDraft().id };
}

import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Cloud, CloudCheck, CloudOff, LoaderCircle } from "lucide-react";
import { supabase } from "../lib/supabase";

type Props = {
  db: Record<string, any>;
  onLoad: (data: Record<string, any>) => void;
  onNotify: (message: string) => void;
  visible: boolean;
};

type CloudRow = { payload: Record<string, any>; updated_at: string };

function hasLocalData(data: Record<string, any>) {
  return (
    [
      "subjects",
      "resources",
      "decks",
      "cards",
      "exams",
      "tasks",
      "topics",
      "events",
      "attempts",
      "mistakes",
      "reviewLogs",
      "recallSessions",
    ].some((key) => Array.isArray(data?.[key]) && data[key].length > 0) ||
    Boolean(data?.activeExam)
  );
}

export default function CloudSync({ db, onLoad, onNotify, visible }: Props) {
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Checking connection…");
  const [ready, setReady] = useState(false);
  const [pendingCloud, setPendingCloud] = useState<CloudRow | null>(null);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestDb = useRef(db);
  latestDb.current = db;

  useEffect(() => {
    if (!supabase) {
      setStatus("Supabase configuration missing");
      return;
    }
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setStatus(error.message);
      setUser(data.session?.user ?? null);
      if (!data.session) setStatus("Local only · Sign in to enable cloud sync");
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (!session) {
        setReady(false);
        setPendingCloud(null);
        setStatus("Local only · Signed out");
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || !user) {
      setReady(false);
      return;
    }
    let active = true;
    setReady(false);
    setBusy(true);
    setStatus("Loading cloud workspace…");
    supabase
      .from("studyhub_workspace")
      .select("payload, updated_at")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        setBusy(false);
        if (error) {
          setStatus(`Cloud read failed: ${error.message}`);
          return;
        }
        if (data) {
          const row = data as CloudRow;
          if (hasLocalData(latestDb.current)) {
            setPendingCloud(row);
            setStatus("Choose which workspace to keep");
          } else {
            onLoad(row.payload);
            setReady(true);
            setStatus(`Synced · ${new Date(row.updated_at).toLocaleString()}`);
          }
        } else {
          setReady(true);
          setStatus("Cloud workspace created from this device");
        }
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!supabase || !user || !ready) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setStatus("Changes pending…");
    saveTimer.current = setTimeout(async () => {
      setStatus("Syncing…");
      const { error } = await supabase.from("studyhub_workspace").upsert(
        {
          user_id: user.id,
          payload: db,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );
      if (error) setStatus(`Sync failed: ${error.message}`);
      else setStatus(`All changes synced · ${new Date().toLocaleTimeString()}`);
    }, 900);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [db, user?.id, ready]);

  const signIn = async () => {
    if (!supabase || !email.trim() || !password) return;
    setBusy(true);
    const result =
      authMode === "signup"
        ? await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: { emailRedirectTo: window.location.origin },
          })
        : await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
    setBusy(false);
    if (result.error) {
      onNotify(result.error.message);
      return;
    }
    if (authMode === "signup" && !result.data.session) {
      onNotify("Account created. Check your email to confirm, then sign in.");
    } else {
      setPassword("");
      onNotify(authMode === "signup" ? "Account created" : "Signed in");
    }
  };

  const keepCloud = () => {
    if (!pendingCloud) return;
    onLoad(pendingCloud.payload);
    setPendingCloud(null);
    setReady(true);
    setStatus("Cloud workspace selected · Syncing…");
  };

  const keepDevice = () => {
    setPendingCloud(null);
    setReady(true);
    setStatus("This device selected · Uploading to cloud…");
  };

  if (!visible) return null;

  if (!supabase) {
    return (
      <section className="settings-section cloud-sync">
        <h2>Cloud sync</h2>
        <p>Supabase URL or publishable key is not configured.</p>
      </section>
    );
  }

  return (
    <section className="settings-section cloud-sync">
      <div className="cloud-sync-heading">
        <div>
          <h2>Cloud sync</h2>
          <p>Keep this workspace available across your devices.</p>
        </div>
        {user ? <CloudCheck size={20} /> : <CloudOff size={20} />}
      </div>
      {user ? (
        <>
          <p className="cloud-sync-status">
            <Cloud size={14} /> {status}
          </p>
          <p className="cloud-sync-email">
            {user.email || "Signed-in account"}
          </p>
          {pendingCloud ? (
            <div className="cloud-sync-conflict">
              <p>
                A cloud workspace and local workspace both contain data. Choose
                one to avoid overwriting either copy.
              </p>
              <p className="muted">
                Cloud last updated:{" "}
                {new Date(pendingCloud.updated_at).toLocaleString()}
              </p>
              <div className="cloud-sync-actions">
                <button className="primary" onClick={keepCloud}>
                  Use cloud data
                </button>
                <button className="secondary" onClick={keepDevice}>
                  Keep this device and upload
                </button>
              </div>
            </div>
          ) : (
            <button
              className="secondary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await supabase.auth.signOut();
                setBusy(false);
                onNotify(
                  "Cloud sync signed out. Local data remains on this device.",
                );
              }}
            >
              Sign out
            </button>
          )}
        </>
      ) : (
        <>
          <p className="cloud-sync-status">
            <CloudOff size={14} /> {status}
          </p>
          <div className="cloud-sync-form">
            <label>
              Email
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
              />
            </label>
            <label>
              Password
              <input
                type="password"
                autoComplete={
                  authMode === "signup" ? "new-password" : "current-password"
                }
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 6 characters"
              />
            </label>
            <div className="cloud-sync-actions">
              <button
                className="primary"
                disabled={busy || !email.trim() || password.length < 6}
                onClick={signIn}
              >
                {busy ? <LoaderCircle size={14} className="spin" /> : null}
                {authMode === "signup" ? "Create account" : "Sign in and sync"}
              </button>
              <button
                className="text-button"
                disabled={busy}
                onClick={() =>
                  setAuthMode(authMode === "signup" ? "signin" : "signup")
                }
              >
                {authMode === "signup"
                  ? "I already have an account"
                  : "Create account"}
              </button>
            </div>
          </div>
          <p className="muted">
            No account is required to use Study Hub locally. Sign in only when
            you want cloud sync.
          </p>
        </>
      )}
    </section>
  );
}

[executed on device: nutjukka-b760mpglightningd4 (cd22b790-ac87-46cb-898e-3f352737d69d)]
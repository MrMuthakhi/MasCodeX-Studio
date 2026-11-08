import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import App from "./App";
import { supabase } from "./cloud";
import "./AuthGate.css";

type WorkspaceRecord = { state: unknown };

export default function AuthGate() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [initialState, setInitialState] = useState<unknown>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const currentUser = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;

    // Token refreshes shouldn't unmount the workspace. Reload only when
    // the signed-in user changes.
    const applySession = (next: Session | null) => {
      if (!alive) return;
      const nextUser = next?.user.id ?? null;
      if (currentUser.current !== nextUser) {
        currentUser.current = nextUser;
        setLoading(true);
        setInitialState(null);
        setError("");
      }
      setSession(next);
      if (!nextUser) setLoading(false);
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      applySession(next);
    });

    void (async () => {
      try {
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (!alive) return;
        if (sessionError) throw sessionError;
        applySession(data.session);
        if (!data.session) setLoading(false);
      } catch {
        if (alive) {
          setError("Could not check your session. Check your connection and retry.");
          setLoading(false);
        }
      }
    })();

    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session?.user.id) return;

    let cancelled = false;
    const userId = session.user.id;
    setLoading(true);
    setError("");

    const timeout = window.setTimeout(() => {
      if (cancelled) return;
      setError("Workspace loading is taking too long. Check your connection and retry.");
      setLoading(false);
    }, 12000);

    void (async () => {
      try {
        const { data, error: fetchError } = await supabase
          .from("user_workspaces")
          .select("state")
          .eq("user_id", userId)
          .maybeSingle();

        if (cancelled) return;
        window.clearTimeout(timeout);

        if (fetchError) {
          setError(`Unable to load saved workspace: ${fetchError.message}`);
          setLoading(false);
          return;
        }

        setInitialState((data as WorkspaceRecord | null)?.state ?? null);
        setError("");
        setLoading(false);
      } catch {
        if (cancelled) return;
        window.clearTimeout(timeout);
        setError("Unable to connect to cloud storage. Retry when online.");
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [session?.user.id, retry]);

  async function signIn(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) setError(signInError.message);
    } catch {
      setError("Unable to sign in. Check your network connection.");
    } finally {
      setBusy(false);
    }
  }

  if (loading)
    return (
      <main className="auth-screen">
        <div className="auth-card auth-loading" role="status">
          <div className="auth-logo">M</div>
          <div className="auth-loader" />
          <h1>Opening your workspace</h1>
          <p>Restoring your projects and conversations…</p>
        </div>
      </main>
    );

  if (!session)
    return (
      <main className="auth-screen">
        <form className="auth-card" onSubmit={(e) => void signIn(e)}>
          <div className="auth-logo">M</div>
          <div className="auth-kicker">PRIVATE DEVELOPER WORKSPACE</div>
          <h1>Welcome to MasCodeX</h1>
          <p>Sign in to continue building.</p>
          {error && <div role="alert" className="auth-error">{error}</div>}
          <label>
            Email
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            Password
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button disabled={busy}>{busy ? "Signing in…" : "Enter studio →"}</button>
          <small>Private access · Protected by Supabase Authentication</small>
        </form>
      </main>
    );

  if (error)
    return (
      <main className="auth-screen">
        <div className="auth-card">
          <div className="auth-logo">M</div>
          <h1>Connection needs attention</h1>
          <p role="alert">{error}</p>
          <button onClick={() => { setError(""); setRetry((v) => v + 1); }}>Retry loading</button>
          <button className="auth-secondary" onClick={() => void supabase.auth.signOut()}>Sign out</button>
        </div>
      </main>
    );

  return (
    <App
      key={session.user.id}
      cloudState={initialState}
      ownerId={session.user.id}
      onSignOut={() => void supabase.auth.signOut()}
    />
  );
}

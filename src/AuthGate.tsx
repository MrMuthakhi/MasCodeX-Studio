import { useEffect, useState } from "react";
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

  useEffect(() => {
    let alive = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      if (!alive) return;
      if (next) setLoading(true);
      setSession(next);
    });
    void supabase.auth.getSession().then(({ data }) => {
      if (alive) { if (data.session) setLoading(true); setSession(data.session); }
    }).catch(() => { if (alive) setLoading(false); });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!session) {
      setInitialState(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    void supabase.from("user_workspaces")
      .select("state")
      .eq("user_id", session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setError(`Unable to load saved workspace: ${error.message}`);
        else { setInitialState((data as WorkspaceRecord | null)?.state ?? null); setError(""); }
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [session?.user.id]);

  async function signIn(event: FormEvent) {
    event.preventDefault();
    setError(""); setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setError(error.message);
    setBusy(false);
  }

  if (loading) return <main className="auth-screen"><div className="auth-card">Loading MasCodeX Studio…</div></main>;
  if (!session) return <main className="auth-screen"><form className="auth-card" onSubmit={e => void signIn(e)}>
    <div className="auth-logo">M</div><h1>MasCodeX Studio</h1>
    <p>Sign in to your private AI workspace.</p>
    {error && <div role="alert" className="auth-error">{error}</div>}
    <label>Email<input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)}/></label>
    <label>Password<input type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)}/></label>
    <button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    <small>Accounts are created by the owner in Supabase. Public registration is disabled.</small>
  </form></main>;

  if (error) return <main className="auth-screen"><div className="auth-card"><p role="alert">{error}</p><button onClick={() => { setError(""); setSession({ ...session }); }}>Retry</button><button onClick={() => void supabase.auth.signOut()}>Sign out</button></div></main>;
  return <App key={session.user.id} cloudState={initialState} ownerId={session.user.id} onSignOut={() => void supabase.auth.signOut()} />;
}

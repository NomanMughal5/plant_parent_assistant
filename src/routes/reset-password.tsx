import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { meta } from "@/components/app/primitives";

export const Route = createFileRoute("/reset-password")({
  head: () => meta("Reset password", "Set a new password for your plant collection."),
  component: Reset,
});

function Reset() {
  const [password, setPassword] = useState("");
  const [ready, setReady] = useState(false);
  const nav = useNavigate();

  useEffect(() => {
    setReady(window.location.hash.includes("type=recovery"));
  }, []);

  return (
    <main className="bg-hero flex min-h-screen items-center justify-center px-4">
      <form
        className="glass-hero w-full max-w-sm space-y-4 rounded-[28px] p-7 text-foreground"
        onSubmit={async (e) => {
          e.preventDefault();
          const { error } = await supabase.auth.updateUser({ password });
          if (error) {
            toast.error(error.message);
            return;
          }
          toast.success("Password updated");
          nav({ to: "/dashboard" });
        }}
      >
        <h1 className="font-display text-2xl font-semibold">Reset password</h1>
        {ready ? (
          <>
            <Input
              type="password"
              minLength={8}
              required
              placeholder="New password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button className="w-full">Set password</Button>
          </>
        ) : (
          <p className="text-sm text-white/75">Open this page from your password reset email.</p>
        )}
      </form>
    </main>
  );
}

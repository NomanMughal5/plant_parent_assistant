import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

const CredentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const instantSignUp = createServerFn({ method: 'POST' })
  .inputValidator((data: unknown) => CredentialsSchema.parse(data))
  .handler(async ({ data }) => {
    const hasAdminKey = Boolean(process.env['SUPABASE_URL'] && process.env['SUPABASE_SERVICE_ROLE_KEY']);
    if (!hasAdminKey) {
      return { ok: false as const, mode: 'client_fallback' as const };
    }

    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
    });

    if (error) {
      return { ok: false as const, mode: 'error' as const, message: error.message };
    }

    return { ok: true as const, userId: created.user?.id ?? null };
  });

export const preflightOAuthUrl = createServerFn({ method: 'POST' })
  .inputValidator((data: unknown) => z.object({ url: z.string().url() }).parse(data))
  .handler(async ({ data }) => {
    try {
      const res = await fetch(data.url, { method: 'GET', redirect: 'manual' });
      const location = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && location) {
        return { ok: true as const, redirectUrl: location };
      }
      const bodyText = await res.text();
      let msg = `OAuth returned status ${res.status}`;
      try {
        const parsed = JSON.parse(bodyText) as { msg?: string; error_description?: string; message?: string };
        msg = parsed.msg ?? parsed.error_description ?? parsed.message ?? msg;
      } catch {
        if (bodyText) msg = bodyText.slice(0, 160);
      }
      return { ok: false as const, message: msg };
    } catch (e) {
      return { ok: false as const, message: (e as Error).message };
    }
  });

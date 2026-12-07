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

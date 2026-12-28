/** A stand-in for the Supabase client, with just what sign-in and sync use. */
export const accountForTests = {
  user: null as string | null,
  next: 'me',
  error: null as object | null,
  profile: null as object | null,
  uploads: [] as { table: string }[],
  /** What the delete-account function was sent, and whether it says Apple is unlinked. */
  deleted: null as unknown,
  unlinked: false,
  providers: ['email'],
  clear() {
    Object.assign(this, { user: null, next: 'me', error: null, profile: null, uploads: [], deleted: null, unlinked: false, providers: ['email'] });
  },
  client: {
    functions: { invoke: async (_: string, { body }: { body: unknown }) => {
        accountForTests.deleted = body;
        return { data: { unlinked: accountForTests.unlinked }, error: accountForTests.error };
      } },
    auth: {
      getSession: async () => ({ data: { session: accountForTests.user ? { user: { id: accountForTests.user, app_metadata: { providers: accountForTests.providers } } } : null } }),
      signInWithOtp: async () => ({ error: accountForTests.error }),
      verifyOtp: async () => {
        if (!accountForTests.error) accountForTests.user = accountForTests.next;
        return { error: accountForTests.error };
      },
      signOut: async () => {
        accountForTests.user = null;
        return { error: null };
      },
    },
    from(table: string) {
      const query = {
        select: () => query,
        eq: () => query,
        gt: () => query,
        order: () => query,
        limit: () => query,
        returns: async () => ({ data: [], error: null }),
        maybeSingle: async () => ({ data: table === 'profiles' && accountForTests.profile ? { data: accountForTests.profile } : null, error: null }),
        upsert: async () => {
          accountForTests.uploads.push({ table });
          return { error: null };
        },
      };
      return query;
    },
  },
};

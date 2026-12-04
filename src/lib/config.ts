const env = import.meta.env
export const config = {
  siteUrl: (env.VITE_SITE_URL as string | undefined) ?? 'https://rosarahimi.github.io/RoQiot',
  supabaseUrl: (env.VITE_SUPABASE_URL as string | undefined) || '',
  supabaseAnonKey: (env.VITE_SUPABASE_ANON_KEY as string | undefined) || '',
  turnstileSiteKey: (env.VITE_TURNSTILE_SITE_KEY as string | undefined) || '',
  social: {
    youtube: (env.VITE_YOUTUBE_URL as string | undefined) || '',
    instagram: (env.VITE_INSTAGRAM_URL as string | undefined) || '',
    x: (env.VITE_X_URL as string | undefined) || '',
    linkedin: (env.VITE_LINKEDIN_URL as string | undefined) || '',
    tiktok: (env.VITE_TIKTOK_URL as string | undefined) || '',
  },
}
export const backendConfigured = Boolean(config.supabaseUrl && config.supabaseAnonKey)

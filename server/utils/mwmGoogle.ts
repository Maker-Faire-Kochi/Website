import { GFORM_PLACEHOLDER } from '../../shared/mwm/googleForm'

/**
 * Mirror a Make with Makey row into its Google Form. Supabase is the record,
 * so this is best-effort: skipped until the form and its entry ids exist.
 */
export async function forwardToGoogleForm(action: string, body: URLSearchParams, tag: string): Promise<boolean> {
  if (!action || GFORM_PLACEHOLDER) return false
  try {
    const res = await fetch(action, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        // Google sometimes soft-blocks bare server UAs.
        'User-Agent':
          'Mozilla/5.0 (compatible; MakerFaireKochi/1.0; +https://makerfaire.in/makewithmakey)',
      },
      body,
      redirect: 'manual',
    })
    // Success is usually 200 or a 302 to the form's thank-you view.
    if (res.status >= 400) {
      console.error(`[${tag}] Google Form rejected`, res.status)
      return false
    }
    return true
  } catch (err) {
    console.error(`[${tag}] Google Form fetch failed`, err)
    return false
  }
}

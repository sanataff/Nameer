import { getToken } from '@clerk/react-router'
import { twJoin } from 'cn'
import { useState, type FormEvent } from 'react'
import { API_BASE_URL } from '@/lib/api'

type PublicRole = 'producer' | 'cafe'

/**
 * TODO: Implement the onboarding flow.
 *
 * The page must be used only while signed in with Clerk.
 *
 * On submit:
 * 1. Get the Clerk token with `useAuth().getToken()`.
 * 2. `POST /api/v1/auth/onboarding` with `{ role }` and the bearer token.
 * 3. On success, fetch `GET /api/v1/auth/me` and redirect by role:
 *      producer -> /supplier/dashboard
 *      cafe     -> /business/home-page-cafes
 *      admin    -> /admin
 * 4. On `409 ALREADY_ONBOARDED`, fetch `/me` and redirect.
 * 5. On `401`, send the user back to `/login`.
 *
 * Only `producer` and `cafe` are allowed here. Never let the client assign
 * `admin`; the backend must enforce that too.
 */
export function OnboardingPage() {
  const [role, setRole] = useState<PublicRole>('producer')
  const [message, setMessage] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    try{
      const token = await getToken()
      if (!token) throw new Error('Please sign in again')
        const response = await fetch(`${API_BASE_URL}/auth/onboarding`, {
      method:'POST',
       headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ role }),
    })
    const result = await response.json()
    if(!response.ok){
      throw new Error(result.error?.message ??`Request failed (${response.status})` );
      

    }
    setMessage(`Profile created for ${result.user.role}.`)


    }
    catch(error){
          setMessage(error instanceof Error ? error.message : 'Could not create your profile.')
 
    }
  }

  return (
    <main className="auth-page">
      <section className="form-screen" aria-labelledby="onboarding-title">
        <header className="auth-heading">
          <h1 id="onboarding-title">Choose your account type</h1>
          <p>This choice is stored with your Nameer profile.</p>
        </header>

        <form className="auth-form" onSubmit={handleSubmit}>
          <fieldset>
            <legend>Account type</legend>

            <label>
              <input
                type="radio"
                name="role"
                value="producer"
                checked={role === 'producer'}
                onChange={() => setRole('producer')}
              />
              Producer (supplier)
            </label>

            <label>
              <input
                type="radio"
                name="role"
                value="cafe"
                checked={role === 'cafe'}
                onChange={() => setRole('cafe')}
              />
              Café
            </label>
          </fieldset>

          {message ? <p role="status">{message}</p> : null}

          <button type="submit">Continue</button>
        </form>
      </section>
    </main>
  )
}

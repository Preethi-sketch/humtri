// web/src/lib/authRoleSignup.js
import { USER_ROLES } from '../config/pricing';

export const VALID_SIGNUP_ROLES = [USER_ROLES.PROVIDER, USER_ROLES.SEEKER];

export function getPostSignupRoute(role) {
  if (role === USER_ROLES.PROVIDER) {
    return '/provider/onboarding';
  }
  return '/seeker/onboarding';
}

/**
 * Signs up a user in Supabase Auth with an explicit account role
 * ('task_provider' or 'task_seeker').
 */
export async function signUpWithRole(supabaseClient, { email, password, role, fullName = '' }) {
  if (!VALID_SIGNUP_ROLES.includes(role)) {
    throw new Error('Please choose either Task Provider or Task Seeker before signing up.');
  }

  const cleanEmail = String(email || '').trim();
  const cleanPassword = String(password || '');

  if (!cleanEmail || !cleanPassword) {
    throw new Error('Email and password are required.');
  }

  const { data, error } = await supabaseClient.auth.signUp({
    email: cleanEmail,
    password: cleanPassword,
    options: {
      data: {
        role,
        account_type: role,
        full_name: String(fullName || '').trim(),
      },
    },
  });

  if (error) {
    throw error;
  }

  return {
    data,
    role,
    redirectTo: getPostSignupRoute(role),
  };
}
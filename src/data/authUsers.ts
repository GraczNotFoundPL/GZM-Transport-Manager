export interface OperatorAccount {
  username: string;
  password: string;
  displayName: string;
  role: string;
  depot: string;
  isAdmin?: boolean;
}

/**
 * Lokalna lista uprawnionych kont operatorów.
 * Dodaj lub edytuj wpisy poniżej, aby przyznać dostęp wybranym osobom.
 */
export const AUTHORIZED_OPERATORS: OperatorAccount[] = [
  {
    username: 'admin',
    password: 'GZM2026!',
    displayName: 'Administrator',
    role: 'Główny betatester',
    depot: 'Program betatestów GZM',
    isAdmin: true,
  },
  {
    username: 'dyspozytor1',
    password: 'Metropolia1!',
    displayName: 'M. Kowalski',
    role: 'Betatester',
    depot: 'Program betatestów GZM',
  },
  {
    username: 'operator2',
    password: 'LiniaM1!',
    displayName: 'A. Nowak',
    role: 'Betatester',
    depot: 'Program betatestów GZM',
  },
];

export interface AuthSession {
  username: string;
  displayName: string;
  role: string;
  depot: string;
  isAdmin: boolean;
  sessionVersion?: number;
  mustChangePassword?: boolean;
}

export function verifyOperatorCredentials(
  username: string,
  password: string
): AuthSession | null {
  const normalizedUser = username.trim().toLowerCase();
  const match = AUTHORIZED_OPERATORS.find(
    (acc) => acc.username.toLowerCase() === normalizedUser && acc.password === password
  );
  if (!match) return null;
  return {
    username: match.username,
    displayName: match.displayName,
    role: match.role,
    depot: match.depot,
    isAdmin: Boolean(match.isAdmin),
  };
}

/** "Familiya Ism" — the order the whole system shows people in. */
export function personName(person: { first_name: string; last_name: string | null }): string {
  return `${person.last_name ?? ''} ${person.first_name}`.trim();
}

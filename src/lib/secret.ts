/** Une carte secrète : son numéro dépasse le nombre officiel de l'extension (« 166/165 »). */
export function isSecret(number: string, official: number): boolean {
  const n = Number(number.replace(/^0+(?=\d)/, ''))
  return official > 0 && /^\d+$/.test(number) && n > official
}

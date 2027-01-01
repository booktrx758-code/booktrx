export function validSession(user: {suspendedAt: Date|null; sessionVersion:number}|null, version:unknown) {
  return !!user && !user.suspendedAt && user.sessionVersion === (version ?? 0)
}

export function verifiedAdmin(proof: { verifiedAt:Date|null; userId:string; sessionKey:string }|null, id:string, key:string|undefined, now=Date.now()) {
  return Boolean(key && proof?.verifiedAt && proof.userId === id && proof.sessionKey === key &&
    proof.verifiedAt.getTime() <= now && now - proof.verifiedAt.getTime() < 8*3600000)
}

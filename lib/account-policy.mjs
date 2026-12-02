const domain = "demo.nemuloker.test";
const username = /^[a-z0-9][a-z0-9_-]{2,31}$/;
const maxAge = 7 * 86400000;
export const demoAccountsEnabled = (env = process.env) => env.NEMU_DEMO_ACCOUNTS === "1";
export function isDemoEmail(email) {
  if (typeof email !== "string") return false;
  const value=email.toLowerCase(), suffix="@"+domain;
  return value.endsWith(suffix)&&username.test(value.slice(0,-suffix.length));
}
export function demoSignupEmail(value) {
  const normalized=value.trim().toLowerCase();
  if(!username.test(normalized))throw Error("Isi nama pengguna seperti rakan-demo. Gunakan 3-32 huruf, angka, garis bawah, atau tanda hubung.");
  return normalized+"@"+domain;
}
export function demoLoginEmail(value) {
  const normalized=value.trim().toLowerCase();
  return normalized.includes("@")?normalized:demoSignupEmail(normalized);
}
export function applicantAccountAllowed(user,env=process.env,now=Date.now()) {
  if(user?.role!=="applicant")return false;
  if(isDemoEmail(user.email)){
    const created=new Date(user.createdAt).getTime();
    return demoAccountsEnabled(env)&&Number.isFinite(created)&&created<=now&&now-created<maxAge;
  }
  return Number(user.emailVerified)===1;
}
